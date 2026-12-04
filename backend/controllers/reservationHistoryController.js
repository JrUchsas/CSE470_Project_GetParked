const { PrismaClient } = require('@prisma/client');
const { createPaymentInvoice } = require('./paymentInvoiceController');
const prisma = new PrismaClient();

// Get reservation history for a user
const getReservationHistoryByUser = async (req, res) => {
  const { userId } = req.params;
  try {
    const reservationHistory = await prisma.reservationHistory.findMany({
      where: {
        userId: userId,
      },
      include: {
        vehicle: true,
        feedback: true,
      },
      orderBy: {
        checkOutTime: 'desc', // Order by most recent
      },
    });
    res.json(reservationHistory);
  } catch (error) {
    console.error('Error fetching reservation history for user:', error);
    res.status(500).json({ error: 'Failed to get reservation history for user' });
  }
};

// Create a reservation history entry (used when checking out)
const createReservationHistory = async (req, res) => {
  const {
    userId,
    slotId,
    vehicleId,
    slotLocation,
    vehiclePlate,
    vehicleModel,
    vehicleType,
    reservedStart,
    reservedEnd,
    checkInTime,
    checkOutTime,
    duration,
    fee
  } = req.body;

  try {
    const reservationHistory = await prisma.reservationHistory.create({
      data: {
        userId,
        slotId,
        vehicleId,
        slotLocation,
        vehiclePlate,
        vehicleModel,
        vehicleType,
        reservedStart: new Date(reservedStart),
        reservedEnd: new Date(reservedEnd),
        checkInTime: new Date(checkInTime),
        checkOutTime: new Date(checkOutTime),
        duration,
        fee,
      },
      include: {
        slot: true,
        vehicle: true,
        user: true,
      },
    });
    res.status(201).json(reservationHistory);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create reservation history' });
  }
};

// Get all reservation history (admin only)
const getAllReservationHistory = async (req, res) => {
  try {
    const reservationHistory = await prisma.reservationHistory.findMany({
      include: {
        user: true,
        slot: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
    res.json(reservationHistory);
  } catch (error) {
    console.error('Error fetching all reservation history:', error);
    res.status(500).json({ error: 'Failed to get reservation history' });
  }
};

// Update payment status for a reservation history entry
const updatePaymentStatus = async (req, res) => {
  const { id } = req.params;
  const { paymentStatus } = req.body;

  try {
    const updatedHistory = await prisma.reservationHistory.update({
      where: { id: id },
      data: { paymentStatus: paymentStatus },
    });

    // If payment status is set to "Paid", create a payment invoice if one does not exist
    if (paymentStatus === 'Paid') {
      try {
        const existingInvoice = await prisma.paymentInvoice.findUnique({
          where: { reservationHistoryId: id },
        });
        if (!existingInvoice) {
          await createPaymentInvoice(id);
        }
      } catch (invoiceError) {
        console.error('Error creating payment invoice during status update:', invoiceError);
      }
    }

    res.json(updatedHistory);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update payment status' });
  }
};

// Get reservation history by ID
const getReservationHistoryById = async (req, res) => {
  const { id } = req.params;
  try {
    const history = await prisma.reservationHistory.findUnique({
      where: { id },
      include: {
        user: true,
        slot: true,
      },
    });

    if (history) {
      res.json(history);
    } else {
      res.status(404).json({ message: 'Reservation history not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to get reservation history by ID' });
  }
};

// @desc    Report a violation for a reservation
// @route   POST /api/reservation-history/:id/violation
// @access  Private/Admin
const reportViolation = async (req, res) => {
  const { id } = req.params;
  const { violationType, penaltyFee } = req.body;

  if (!violationType || penaltyFee === undefined || penaltyFee === null || penaltyFee === '') {
    return res.status(400).json({ message: 'Violation type and penalty fee are required.' });
  }

  try {
    const updatedHistory = await prisma.reservationHistory.update({
      where: { id: id },
      data: {
        violationType,
        penaltyFee: parseInt(penaltyFee, 10),
        paymentStatus: 'Not Paid', // Ensure payment status reflects the new penalty
      },
    });

    res.json(updatedHistory);
  } catch (error) {
    res.status(500).json({ message: 'Failed to report violation.' });
  }
};

// @desc    Update a reservation
// @route   PUT /api/reservation-history/:id
// @access  Private/Admin
const updateReservation = async (req, res) => {
  const { id } = req.params;
  const {
    userId,
    slotId,
    vehicleId,
    slotLocation,
    vehiclePlate,
    vehicleModel,
    vehicleType,
    reservedStart,
    reservedEnd,
    checkInTime,
    checkOutTime,
    duration,
    fee,
    paymentStatus,
    violationType,
    penaltyFee,
  } = req.body;

  const parseOptionalInt = (val) => {
    if (val === undefined) return undefined;
    if (val === '' || val === null) return null;
    const parsed = parseInt(val, 10);
    return Number.isNaN(parsed) ? undefined : parsed;
  };

  try {
    const updatedReservation = await prisma.reservationHistory.update({
      where: { id },
      data: {
        userId,
        slotId,
        vehicleId,
        slotLocation,
        vehiclePlate,
        vehicleModel,
        vehicleType,
        reservedStart: reservedStart ? new Date(reservedStart) : undefined,
        reservedEnd: reservedEnd ? new Date(reservedEnd) : undefined,
        checkInTime: checkInTime === undefined ? undefined : (checkInTime ? new Date(checkInTime) : null),
        checkOutTime: checkOutTime === undefined ? undefined : (checkOutTime ? new Date(checkOutTime) : null),
        duration: duration === undefined || duration === '' ? undefined : parseInt(duration, 10),
        fee: parseOptionalInt(fee),
        paymentStatus: paymentStatus || undefined,
        violationType: violationType === undefined ? undefined : (violationType || null),
        penaltyFee: parseOptionalInt(penaltyFee),
      },
    });
    res.json(updatedReservation);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update reservation', details: error.message });
  }
};

// @desc    Delete a reservation
// @route   DELETE /api/reservation-history/:id
// @access  Private (owner or admin)
const deleteReservation = async (req, res) => {
  const { id } = req.params;
  try {
    const existing = await prisma.reservationHistory.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ message: 'Reservation not found' });
    }
    if (req.user.role !== 'admin' && existing.userId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this reservation' });
    }

    await prisma.reservationHistory.delete({
      where: { id },
    });
    res.json({ message: 'Reservation deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete reservation', details: error.message });
  }
};

module.exports = {
  getReservationHistoryByUser,
  createReservationHistory,
  getAllReservationHistory,
  updatePaymentStatus,
  getReservationHistoryById,
  reportViolation,
  updateReservation,
  deleteReservation,
};