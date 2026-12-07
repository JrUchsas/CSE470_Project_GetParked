const prisma = require('../prisma/client');
const { calculateParkingCharges, getActivePricingConfig } = require('../utils/pricing');
const { releaseOrPromoteSlot } = require('../utils/slotLifecycle');

// Helper function to check if current time is within reservation window
const isTimeWithinReservation = (currentTime, bookingStart, bookingEnd) => {
  if (!bookingStart || !bookingEnd) return false;
  const now = new Date(currentTime);
  const start = new Date(bookingStart);
  const end = new Date(bookingEnd);

  // Allow check-in 15 minutes before the start time until bookingEnd
  const allowedStart = new Date(start.getTime() - 15 * 60 * 1000);
  const allowedEnd = new Date(end.getTime());

  return now >= allowedStart && now <= allowedEnd;
};

// Shared helper to finalize a parking session check-out
const finalizeCheckOutSession = async (parkingSession) => {
  const checkOutTime = new Date();
  const pricingConfig = await getActivePricingConfig();
  const {
    durationMinutes,
    finalCalculatedFee,
    violationType,
    penaltyFee,
  } = calculateParkingCharges(
    parkingSession.vehicle.type,
    parkingSession.checkInTime,
    checkOutTime,
    parkingSession.slot.bookingEnd,
    pricingConfig
  );

  const updatedParkingSession = await prisma.parkingSession.update({
    where: { id: parkingSession.id },
    data: {
      checkOutTime,
      duration: durationMinutes,
      fee: finalCalculatedFee,
    },
  });

  const reservationHistory = await prisma.reservationHistory.create({
    data: {
      userId: parkingSession.vehicle.ownerId,
      slotId: parkingSession.slotId,
      vehicleId: parkingSession.vehicleId,
      slotLocation: parkingSession.slot.location,
      vehiclePlate: parkingSession.vehicle.licensePlate,
      vehicleModel: parkingSession.vehicle.model,
      vehicleType: parkingSession.vehicle.type,
      reservedStart: parkingSession.slot.bookingStart || parkingSession.checkInTime,
      reservedEnd: parkingSession.slot.bookingEnd || checkOutTime,
      checkInTime: parkingSession.checkInTime,
      checkOutTime,
      duration: durationMinutes,
      fee: finalCalculatedFee,
      paymentStatus: 'Not Paid',
      violationType,
      penaltyFee,
    },
  });

  await prisma.booking.updateMany({
    where: {
      slotId: parkingSession.slotId,
      status: 'ACTIVE',
    },
    data: { status: 'COMPLETED' },
  });

  await prisma.shareRequest.updateMany({
    where: {
      slotId: parkingSession.slotId,
      status: 'PENDING',
    },
    data: { status: 'CANCELLED' },
  });

  await releaseOrPromoteSlot(parkingSession.slotId);

  // Close any stale un-checked-out duplicate sessions for this bay cleanly
  await prisma.parkingSession.updateMany({
    where: {
      slotId: parkingSession.slotId,
      id: { not: parkingSession.id },
      OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }],
    },
    data: {
      checkOutTime,
      duration: 0,
      fee: 0,
    },
  });

  return {
    ...updatedParkingSession,
    reservationHistory,
  };
};

// Log check-in
const checkIn = async (req, res) => {
  const { vehicleId, slotId } = req.body;
  try {
    if (!vehicleId || !slotId) {
      return res.status(400).json({ error: 'Vehicle ID and Slot ID are required' });
    }

    const vehicle = await prisma.vehicle.findUnique({
      where: { id: vehicleId },
      include: { owner: { select: { id: true, name: true } } },
    });
    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      include: { user: { select: { id: true, name: true } }, vehicle: true },
    });

    if (!vehicle || !slot) {
      return res.status(404).json({ error: 'Vehicle or Slot not found' });
    }

    if (req.user.role !== 'admin' && vehicle.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to check in this vehicle' });
    }

    if (slot.status !== 'Reserved') {
      return res.status(400).json({ error: 'Slot must be reserved before check-in' });
    }

    if (slot.reservedBy !== vehicle.ownerId) {
      return res.status(403).json({ error: 'Slot is not reserved by this vehicle owner' });
    }

    if (slot.vehicleId && slot.vehicleId !== vehicleId) {
      return res.status(400).json({ error: 'Vehicle does not match the reservation' });
    }

    if (slot.type && vehicle.type && slot.type.toLowerCase() !== vehicle.type.toLowerCase()) {
      return res.status(400).json({ error: 'Vehicle type does not match slot type' });
    }

    const currentTime = new Date();
    if (!isTimeWithinReservation(currentTime, slot.bookingStart, slot.bookingEnd)) {
      return res.status(400).json({
        error: 'Current time is not within your reserved slot time. You can check in 15 minutes before your reservation starts until your reservation ends.',
        currentTime: currentTime.toISOString(),
        reservationStart: slot.bookingStart,
        reservationEnd: slot.bookingEnd,
      });
    }

    const parkingSession = await prisma.parkingSession.create({
      data: {
        vehicle: { connect: { id: vehicleId } },
        slot: { connect: { id: slotId } },
        checkOutTime: null,
      },
    });

    await prisma.slot.update({
      where: { id: slotId },
      data: {
        status: 'Occupied',
        vehicleId,
      },
    });

    res.status(201).json(parkingSession);
  } catch (error) {
    res.status(500).json({ error: 'Failed to check-in' });
  }
};

// Log check-out by parking session ID
const checkOut = async (req, res) => {
  const { id } = req.params;
  try {
    const parkingSession = await prisma.parkingSession.findUnique({
      where: { id },
      include: {
        vehicle: { include: { owner: { select: { id: true, name: true } } } },
        slot: true,
      },
    });

    if (!parkingSession) {
      return res.status(404).json({ error: 'Parking session not found' });
    }

    if (
      req.user.role !== 'admin' &&
      parkingSession.vehicle?.ownerId !== req.user.id &&
      parkingSession.slot?.reservedBy !== req.user.id
    ) {
      return res.status(403).json({ error: 'Not authorized to check out this session' });
    }

    if (parkingSession.checkOutTime) {
      return res.status(400).json({ error: 'Parking session already checked out' });
    }

    const updatedParkingSession = await finalizeCheckOutSession(parkingSession);
    res.json(updatedParkingSession);
  } catch (error) {
    res.status(500).json({ error: 'Failed to check-out' });
  }
};

// Get parking session by slot ID
const getParkingSessionBySlot = async (req, res) => {
  const { slotId } = req.params;
  try {
    const parkingSession = await prisma.parkingSession.findFirst({
      where: {
        slotId,
        OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }],
      },
      include: {
        vehicle: true,
        slot: true,
      },
      orderBy: { checkInTime: 'desc' },
    });

    if (!parkingSession) {
      return res.status(404).json({
        error: 'No active parking session found for this slot',
        slotId,
      });
    }

    if (
      req.user.role !== 'admin' &&
      parkingSession.vehicle?.ownerId !== req.user.id &&
      parkingSession.slot?.reservedBy !== req.user.id
    ) {
      return res.status(403).json({ error: 'Not authorized to view this parking session' });
    }

    res.json(parkingSession);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get parking session' });
  }
};

// Get all parking sessions for a user
const getParkingSessionsByUser = async (req, res) => {
  const { userId } = req.params;
  if (req.user.role !== 'admin' && req.user.id !== userId) {
    return res.status(403).json({ error: 'Not authorized to view another user\'s parking sessions' });
  }

  try {
    const parkingSessions = await prisma.parkingSession.findMany({
      where: {
        vehicle: { ownerId: userId },
      },
      include: {
        vehicle: true,
        slot: true,
      },
      orderBy: { checkInTime: 'desc' },
    });
    res.json(parkingSessions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get parking sessions for user' });
  }
};

// Check-out by slot ID
const checkOutBySlot = async (req, res) => {
  const { slotId } = req.params;
  try {
    const parkingSession = await prisma.parkingSession.findFirst({
      where: {
        slotId,
        OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }],
      },
      include: { vehicle: true, slot: true },
      orderBy: { checkInTime: 'desc' },
    });

    if (!parkingSession) {
      const totalSessionsForSlot = await prisma.parkingSession.count({
        where: { slotId },
      });
      const slot = await prisma.slot.findUnique({ where: { id: slotId } });

      if (slot && slot.status === 'Occupied') {
        if (req.user.role !== 'admin' && slot.reservedBy !== req.user.id) {
          return res.status(403).json({ error: 'Not authorized to check out this bay' });
        }

        await releaseOrPromoteSlot(slotId);

        return res.status(404).json({
          error: 'No active parking session found for this slot. Slot status has been corrected.',
          slotId,
          totalSessionsForSlot,
          statusFixed: true,
        });
      }

      return res.status(404).json({
        error: 'No active parking session found for this slot',
        slotId,
        totalSessionsForSlot,
      });
    }

    if (
      req.user.role !== 'admin' &&
      parkingSession.vehicle?.ownerId !== req.user.id &&
      parkingSession.slot?.reservedBy !== req.user.id
    ) {
      return res.status(403).json({ error: 'Not authorized to check out this bay' });
    }

    if (!parkingSession.vehicle || !parkingSession.slot) {
      return res.status(404).json({
        error: 'Active parking session is missing linked vehicle or slot details.',
        slotId,
      });
    }

    const updatedParkingSession = await finalizeCheckOutSession(parkingSession);
    res.json(updatedParkingSession);
  } catch (error) {
    res.status(500).json({ error: 'Failed to check-out' });
  }
};

// Debug endpoint to check all parking sessions (admin)
const getAllParkingSessions = async (req, res) => {
  try {
    const sessions = await prisma.parkingSession.findMany({
      include: {
        vehicle: true,
        slot: true,
      },
      orderBy: { checkInTime: 'desc' },
    });

    const activeSessions = sessions.filter((session) => !session.checkOutTime);

    res.json({
      totalSessions: sessions.length,
      activeSessions: activeSessions.length,
      sessions: sessions.map((session) => ({
        id: session.id,
        slotId: session.slotId,
        slotLocation: session.slot?.location,
        vehiclePlate: session.vehicle?.licensePlate,
        checkInTime: session.checkInTime,
        checkOutTime: session.checkOutTime,
        isActive: !session.checkOutTime,
        duration: session.duration,
        fee: session.fee,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get parking sessions' });
  }
};

// Repair function to fix data inconsistencies (admin)
const repairSlotStatuses = async (req, res) => {
  try {
    const occupiedSlots = await prisma.slot.findMany({
      where: { status: 'Occupied' },
      include: { vehicle: true },
    });

    let repairedCount = 0;

    for (const slot of occupiedSlots) {
      const activeSessions = await prisma.parkingSession.findMany({
        where: { slotId: slot.id },
        orderBy: { checkInTime: 'desc' },
      });

      const activeSession = activeSessions.find((session) => !session.checkOutTime);

      if (!activeSession) {
        await releaseOrPromoteSlot(slot.id);
        repairedCount += 1;
      }
    }

    res.json({
      message: 'Slot status repair completed',
      totalOccupiedSlots: occupiedSlots.length,
      repairedSlots: repairedCount,
      details: occupiedSlots.map((slot) => ({
        id: slot.id,
        location: slot.location,
        status: slot.status,
        vehiclePlate: slot.vehicle?.licensePlate,
      })),
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to repair slot statuses' });
  }
};

module.exports = {
  checkIn,
  checkOut,
  checkOutBySlot,
  getParkingSessionBySlot,
  getParkingSessionsByUser,
  getAllParkingSessions,
  repairSlotStatuses,
  calculateParkingCharges,
};
