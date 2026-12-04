const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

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

// Shared helper for fee & violation calculation
const calculateParkingCharges = (vehicleTypeRaw, checkInTimeRaw, checkOutTime, bookingEndRaw) => {
  const checkInTime = new Date(checkInTimeRaw);
  const durationMinutes = Math.max(1, Math.ceil((checkOutTime - checkInTime) / (1000 * 60)));

  let hourlyRate = 0;
  const vehicleType = (vehicleTypeRaw || '').toLowerCase();

  if (vehicleType === 'car' || vehicleType === 'suv') {
    hourlyRate = 120;
  } else if (vehicleType === 'van' || vehicleType === 'minibus') {
    hourlyRate = 140;
  } else if (vehicleType === 'bike') {
    hourlyRate = 100;
  }

  const ratePerMinute = hourlyRate / 60;
  const parkingFee = Math.round(ratePerMinute * durationMinutes);
  const onlineReservationFee = 20;
  let finalCalculatedFee = parkingFee + onlineReservationFee;

  let violationType = null;
  let penaltyFee = 0;
  if (bookingEndRaw) {
    const bookingEnd = new Date(bookingEndRaw);
    if (!isNaN(bookingEnd.getTime()) && checkOutTime > bookingEnd) {
      const overstayMinutes = Math.ceil((checkOutTime - bookingEnd) / (1000 * 60));
      if (overstayMinutes > 0) {
        violationType = 'Overstay';
        penaltyFee = Math.round(overstayMinutes * 1); // 1 Taka per minute
        finalCalculatedFee += penaltyFee;
      }
    }
  }

  return { durationMinutes, finalCalculatedFee, violationType, penaltyFee };
};

// Shared helper to finalize a parking session check-out
const finalizeCheckOutSession = async (parkingSession) => {
  const checkOutTime = new Date();
  const {
    durationMinutes,
    finalCalculatedFee,
    violationType,
    penaltyFee,
  } = calculateParkingCharges(
    parkingSession.vehicle.type,
    parkingSession.checkInTime,
    checkOutTime,
    parkingSession.slot.bookingEnd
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

  await prisma.slot.update({
    where: { id: parkingSession.slotId },
    data: {
      status: 'Available',
      reservedBy: null,
      vehicleId: null,
      bookingStart: null,
      bookingEnd: null,
    },
  });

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
      include: { owner: true }
    });
    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      include: { user: true, vehicle: true }
    });

    if (!vehicle || !slot) {
      return res.status(404).json({ error: 'Vehicle or Slot not found' });
    }

    // Check if slot is reserved
    if (slot.status !== 'Reserved') {
      return res.status(400).json({ error: 'Slot must be reserved before check-in' });
    }

    // Check if the slot is reserved by the vehicle owner
    if (slot.reservedBy !== vehicle.ownerId) {
      return res.status(403).json({ error: 'Slot is not reserved by this vehicle owner' });
    }

    // Check if the reserved vehicle matches the check-in vehicle (if a vehicle was assigned)
    if (slot.vehicleId && slot.vehicleId !== vehicleId) {
      return res.status(400).json({ error: 'Vehicle does not match the reservation' });
    }

    if (slot.type && vehicle.type && slot.type.toLowerCase() !== vehicle.type.toLowerCase()) {
      return res.status(400).json({ error: 'Vehicle type does not match slot type' });
    }

    // Validate reservation time
    const currentTime = new Date();
    if (!isTimeWithinReservation(currentTime, slot.bookingStart, slot.bookingEnd)) {
      return res.status(400).json({
        error: 'Current time is not within your reserved slot time. You can check in 15 minutes before your reservation starts until your reservation ends.',
        currentTime: currentTime.toISOString(),
        reservationStart: slot.bookingStart,
        reservationEnd: slot.bookingEnd
      });
    }

    const parkingSession = await prisma.parkingSession.create({
      data: {
        vehicle: { connect: { id: vehicleId } },
        slot: { connect: { id: slotId } },
        checkOutTime: null,
      },
    });

    // Update slot status to Occupied while preserving reservation details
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
        vehicle: {
          include: { owner: true }
        },
        slot: true
      }
    });

    if (!parkingSession) {
      return res.status(404).json({ error: 'Parking session not found' });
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
        slotId: slotId,
        OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }],
      }, // Find active session
      include: {
        vehicle: true,
        slot: true
      },
      orderBy: { checkInTime: 'desc' },
    });

    if (!parkingSession) {
      const allSessionsCount = await prisma.parkingSession.count({
        where: { slotId: slotId },
      });

      return res.status(404).json({
        error: 'No active parking session found for this slot',
        slotId: slotId,
        allSessions: allSessionsCount,
      });
    }

    res.json(parkingSession);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get parking session', details: error.message });
  }
};

// Get all parking sessions for a user
const getParkingSessionsByUser = async (req, res) => {
  const { userId } = req.params;
  try {
    const parkingSessions = await prisma.parkingSession.findMany({
      where: {
        vehicle: {
          ownerId: userId,
        },
      },
      include: {
        vehicle: true, // Include vehicle details
        slot: true,    // Include slot details
      },
      orderBy: {
        checkInTime: 'desc', // Order by most recent
      },
    });
    res.json(parkingSessions);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get parking sessions for user' });
  }
};

// Check-out by slot ID (alternative method)
const checkOutBySlot = async (req, res) => {
  const { slotId } = req.params;
  try {

    

    const parkingSession = await prisma.parkingSession.findFirst({
      where: {
        slotId: slotId,
        OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }],
      },
      include: { vehicle: true, slot: true },
      orderBy: { checkInTime: 'desc' },
    });

    if (!parkingSession) {
      const totalSessionsForSlot = await prisma.parkingSession.count({
        where: { slotId: slotId },
      });
      // Check if the slot status is inconsistent (shows Occupied but no active session)
      const slot = await prisma.slot.findUnique({ where: { id: slotId } });

      if (slot && slot.status === 'Occupied') {

        // Fix the slot status
        await prisma.slot.update({
          where: { id: slotId },
          data: {
            status: 'Available',
            reservedBy: null,
            vehicleId: null,
            bookingStart: null,
            bookingEnd: null,
          },
        });

        return res.status(404).json({
          error: 'No active parking session found for this slot. Slot status has been corrected.',
          slotId: slotId,
          totalSessionsForSlot,
          statusFixed: true,
        });
      }

      return res.status(404).json({
        error: 'No active parking session found for this slot',
        slotId: slotId,
        totalSessionsForSlot,
      });
    }

    if (!parkingSession.vehicle || !parkingSession.slot) {
      return res.status(404).json({
        error: 'Active parking session is missing linked vehicle or slot details.',
        slotId: slotId,
      });
    }

    const updatedParkingSession = await finalizeCheckOutSession(parkingSession);
    res.json(updatedParkingSession);
  } catch (error) {
    res.status(500).json({ error: 'Failed to check-out', details: error.message });
  }
};

// Debug endpoint to check all parking sessions
const getAllParkingSessions = async (req, res) => {
  try {
    const sessions = await prisma.parkingSession.findMany({
      include: {
        vehicle: true,
        slot: true
      },
      orderBy: {
        checkInTime: 'desc'
      }
    });

    // Also get active sessions count
    const activeSessions = sessions.filter(session => !session.checkOutTime);

    res.json({
      totalSessions: sessions.length,
      activeSessions: activeSessions.length,
      sessions: sessions.map(session => ({
        id: session.id,
        slotId: session.slotId,
        slotLocation: session.slot?.location,
        vehiclePlate: session.vehicle?.licensePlate,
        checkInTime: session.checkInTime,
        checkOutTime: session.checkOutTime,
        isActive: !session.checkOutTime,
        duration: session.duration,
        fee: session.fee
      }))
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get parking sessions' });
  }
};

// Repair function to fix data inconsistencies
const repairSlotStatuses = async (req, res) => {
  try {

    // Get all slots that show as Occupied
    const occupiedSlots = await prisma.slot.findMany({
      where: { status: 'Occupied' },
      include: { vehicle: true }
    });

    let repairedCount = 0;

    for (const slot of occupiedSlots) {
      // Check if there's an active parking session for this slot
      const activeSessions = await prisma.parkingSession.findMany({
        where: { slotId: slot.id },
        orderBy: { checkInTime: 'desc' }
      });

      const activeSession = activeSessions.find(session => !session.checkOutTime);

      if (!activeSession) {
        // No active session but slot shows Occupied - fix it

        await prisma.slot.update({
          where: { id: slot.id },
          data: {
            status: 'Available',
            reservedBy: null,
            vehicleId: null,
            bookingStart: null,
            bookingEnd: null,
          },
        });

        repairedCount++;
      }
    }

    res.json({
      message: 'Slot status repair completed',
      totalOccupiedSlots: occupiedSlots.length,
      repairedSlots: repairedCount,
      details: occupiedSlots.map(slot => ({
        id: slot.id,
        location: slot.location,
        status: slot.status,
        vehiclePlate: slot.vehicle?.licensePlate
      }))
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