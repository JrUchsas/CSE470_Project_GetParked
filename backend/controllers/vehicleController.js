const { calculateParkingCharges, getActivePricingConfig } = require('../utils/pricing');
const { releaseOrPromoteSlot } = require('../utils/slotLifecycle');
const prisma = require('../prisma/client');

// Create a new vehicle
const createVehicle = async (req, res) => {
  const { licensePlate, model, color, type, ownerId: requestedOwnerId } = req.body;
  const ownerId =
    req.user?.role === 'admin' && requestedOwnerId ? requestedOwnerId : req.user?.id || requestedOwnerId;
  if (!licensePlate || !model || !color || !type || !ownerId) {
    return res.status(400).json({ error: 'All vehicle fields are required' });
  }
  try {
    const newVehicle = await prisma.vehicle.create({
      data: {
        licensePlate: licensePlate.trim(),
        model: model.trim(),
        color: color.trim(),
        type,
        owner: { connect: { id: ownerId } },
      },
    });
    res.status(201).json(newVehicle);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'A vehicle with this license plate already exists' });
    }
    res.status(500).json({ error: 'Failed to create vehicle' });
  }
};

// Get all vehicles for a user
const getVehiclesByOwner = async (req, res) => {
  const { ownerId } = req.params;
  if (req.user && req.user.role !== 'admin' && req.user.id !== ownerId) {
    return res.status(403).json({ error: 'Not authorized to view another user\'s vehicles' });
  }
  try {
    const vehicles = await prisma.vehicle.findMany({
      where: { ownerId },
    });
    res.json(vehicles);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get vehicles' });
  }
};

// Update a vehicle
const updateVehicle = async (req, res) => {
  const { id } = req.params;
  const { licensePlate, model, color, type } = req.body;

  try {
    const existingVehicle = await prisma.vehicle.findUnique({ where: { id } });
    if (!existingVehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    if (req.user && req.user.role !== 'admin' && existingVehicle.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to update this vehicle' });
    }

    let message = 'Vehicle updated successfully.';

    // Check if vehicle type is being changed
    if (type && existingVehicle.type !== type) {
      // Find any active parking sessions for this vehicle
      const activeParkingSessions = await prisma.parkingSession.findMany({
        where: {
          vehicleId: id,
          OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }],
        },
        include: { slot: true },
      });

      for (const session of activeParkingSessions) {
        if (
          session.slot &&
          session.slot.type &&
          session.slot.type.toLowerCase() !== String(type).toLowerCase()
        ) {
          // Type mismatch: close the session cleanly using the standard fee calculation
          const checkOutTime = new Date();
          const pricingConfig = await getActivePricingConfig();
          const {
            durationMinutes,
            finalCalculatedFee,
            violationType,
            penaltyFee,
          } = calculateParkingCharges(
            existingVehicle.type,
            session.checkInTime,
            checkOutTime,
            session.slot.bookingEnd,
            pricingConfig
          );

          await prisma.parkingSession.update({
            where: { id: session.id },
            data: {
              checkOutTime,
              duration: durationMinutes,
              fee: finalCalculatedFee,
            },
          });

          await prisma.reservationHistory.create({
            data: {
              userId: existingVehicle.ownerId,
              slotId: session.slot.id,
              vehicleId: existingVehicle.id,
              slotLocation: session.slot.location,
              vehiclePlate: licensePlate || existingVehicle.licensePlate,
              vehicleModel: model || existingVehicle.model,
              vehicleType: existingVehicle.type,
              reservedStart: session.slot.bookingStart || session.checkInTime,
              reservedEnd: session.slot.bookingEnd || checkOutTime,
              checkInTime: session.checkInTime,
              checkOutTime,
              duration: durationMinutes,
              fee: finalCalculatedFee,
              paymentStatus: 'Not Paid',
              violationType,
              penaltyFee,
            },
          });

          await prisma.booking.updateMany({
            where: { slotId: session.slot.id, status: 'ACTIVE' },
            data: { status: 'COMPLETED' },
          });

          // Clear or promote the slot
          await releaseOrPromoteSlot(session.slot.id);

          message += ` Reservation for slot ${session.slot.location} was closed due to vehicle type mismatch.`;
        }
      }
    }

    const updatedVehicle = await prisma.vehicle.update({
      where: { id },
      data: {
        licensePlate,
        model,
        color,
        type,
      },
    });
    res.json({ ...updatedVehicle, message });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'A vehicle with this license plate already exists' });
    }
    res.status(500).json({ error: 'Failed to update vehicle' });
  }
};

// Delete a vehicle
const deleteVehicle = async (req, res) => {
  const { id } = req.params;
  try {
    const existingVehicle = await prisma.vehicle.findUnique({ where: { id } });
    if (!existingVehicle) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    if (req.user && req.user.role !== 'admin' && existingVehicle.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to delete this vehicle' });
    }
    const activeOccupiedSlot = await prisma.slot.findFirst({
      where: { vehicleId: id, status: 'Occupied' },
    });
    if (activeOccupiedSlot) {
      return res.status(400).json({
        error: 'Cannot delete a vehicle that is currently checked in. Please check out first.',
      });
    }
    await prisma.vehicle.delete({
      where: { id },
    });
    res.status(200).json({ message: 'Vehicle deleted.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete vehicle' });
  }
};

// Get all vehicles
const getAllVehicles = async (req, res) => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
    res.json(vehicles);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get all vehicles' });
  }
};

module.exports = {
  createVehicle,
  getVehiclesByOwner,
  updateVehicle,
  deleteVehicle,
  getAllVehicles,
};
