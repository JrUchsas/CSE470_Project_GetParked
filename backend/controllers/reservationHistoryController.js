const crypto = require('crypto');
const { createPaymentInvoice } = require('./paymentInvoiceController');
const prisma = require('../prisma/client');

const SAFE_HISTORY_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  contact: true,
  role: true,
};

const validateSandboxPayment = (paymentMethod, paymentDetails = {}, isAdmin = false) => {
  const method = (paymentMethod || '').trim();

  if (method === 'Card') {
    const digits = String(paymentDetails.cardNumber || '').replace(/\s+/g, '');
    const expiry = String(paymentDetails.expiry || '').trim();
    const cvc = String(paymentDetails.cvc || '').trim();

    if (!/^\d{16}$/.test(digits)) {
      return { error: 'Enter a valid 16-digit card number.' };
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      return { error: 'Enter expiry in MM/YY format.' };
    }
    if (!/^\d{3,4}$/.test(cvc)) {
      return { error: 'Enter a valid 3 or 4 digit CVC.' };
    }

    return {
      paymentMethod: 'Card',
      paymentAccount: `**** **** **** ${digits.slice(-4)}`,
    };
  }

  if (method === 'Mobile Banking') {
    const phone = String(paymentDetails.mobileNumber || '').replace(/[\s-]/g, '');
    const pin = String(paymentDetails.pin || '').trim();
    const provider = String(paymentDetails.provider || 'bKash').trim();
    const safeProvider = ['bKash', 'Nagad', 'Rocket', 'Upay'].includes(provider) ? provider : 'bKash';

    if (!/^\d{10,15}$/.test(phone)) {
      return { error: 'Enter a valid 10-15 digit mobile banking number.' };
    }
    if (!/^\d{4,6}$/.test(pin)) {
      return { error: 'Enter a valid 4-6 digit PIN/OTP.' };
    }

    return {
      paymentMethod: `Mobile Banking (${safeProvider})`,
      paymentAccount: `${phone.slice(0, 3)}****${phone.slice(-3)}`,
    };
  }

  if (method === 'Wallet' || method === 'Gate Wallet') {
    return {
      paymentMethod: 'Gate Wallet',
      paymentAccount: 'Prepaid Balance',
    };
  }

  if (isAdmin && method === 'Online') {
    return {
      paymentMethod: 'Online',
      paymentAccount: null,
    };
  }

  return { error: 'Please select a supported payment method (Card, Mobile Banking, or Gate Wallet).' };
};

// Get reservation history for a user
const getReservationHistoryByUser = async (req, res) => {
  const { userId } = req.params;
  if (req.user && req.user.role !== 'admin' && req.user.id !== userId) {
    return res.status(403).json({ error: 'Not authorized to view another user\'s history' });
  }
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
    userId: requestedUserId,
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
  const userId =
    req.user && req.user.role !== 'admin' ? req.user.id : requestedUserId || req.user?.id;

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
        user: { select: SAFE_HISTORY_USER_SELECT },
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
        user: { select: SAFE_HISTORY_USER_SELECT },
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
  const { paymentStatus, paymentMethod, paymentDetails } = req.body;

  if (!['Paid', 'Not Paid'].includes(paymentStatus)) {
    return res.status(400).json({ error: 'Invalid payment status value' });
  }

  if (req.user && req.user.role !== 'admin' && paymentStatus !== 'Paid') {
    return res.status(403).json({ error: 'Drivers can only settle payments as Paid' });
  }

  try {
    const existing = await prisma.reservationHistory.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: 'Reservation history not found' });
    }

    if (req.user && req.user.role !== 'admin' && existing.userId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to pay for this reservation' });
    }

    if (paymentStatus === 'Paid' && existing.paymentStatus === 'Paid') {
      const existingInvoice = await prisma.paymentInvoice.findUnique({
        where: { reservationHistoryId: id },
      });
      return res.json({ ...existing, invoice: existingInvoice || null });
    }

    let paymentMeta = {};
    if (paymentStatus === 'Paid') {
      const validated = validateSandboxPayment(
        paymentMethod,
        paymentDetails,
        req.user?.role === 'admin'
      );
      if (validated.error) {
        return res.status(400).json({ error: validated.error });
      }
      paymentMeta = {
        ...validated,
        transactionId: `TXN-${Date.now().toString(36).toUpperCase()}-${crypto
          .randomBytes(2)
          .toString('hex')
          .toUpperCase()}`,
      };
    }

    const updatedHistory = await prisma.reservationHistory.update({
      where: { id },
      data: { paymentStatus },
    });

    let invoice = null;
    if (paymentStatus === 'Paid') {
      try {
        const existingInvoice = await prisma.paymentInvoice.findUnique({
          where: { reservationHistoryId: id },
        });
        invoice =
          existingInvoice || (await createPaymentInvoice(id, paymentMeta));
      } catch (invoiceError) {
        console.error('Error creating payment invoice during status update:', invoiceError);
      }
    }

    res.json({ ...updatedHistory, invoice });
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
        user: { select: SAFE_HISTORY_USER_SELECT },
        slot: true,
      },
    });

    if (!history) {
      return res.status(404).json({ message: 'Reservation history not found' });
    }

    if (req.user && req.user.role !== 'admin' && history.userId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to view this reservation history' });
    }

    res.json(history);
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

  const parsedPenalty = parseInt(penaltyFee, 10);
  if (Number.isNaN(parsedPenalty) || parsedPenalty < 0) {
    return res.status(400).json({ message: 'Penalty fee must be a non-negative integer.' });
  }

  try {
    const existing = await prisma.reservationHistory.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ message: 'Reservation history not found.' });
    }

    const baseFee = Math.max(0, (existing.fee ?? 0) - (existing.penaltyFee ?? 0));
    const updatedHistory = await prisma.reservationHistory.update({
      where: { id },
      data: {
        violationType,
        penaltyFee: parsedPenalty,
        fee: baseFee + parsedPenalty,
        paymentStatus: 'Not Paid',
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

  const parseNonNegativeInt = (val) => {
    if (val === undefined) return { value: undefined };
    if (val === '' || val === null) return { value: null };
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed) || parsed < 0) return { error: true };
    return { value: parsed };
  };

  if (paymentStatus !== undefined && !['Paid', 'Not Paid'].includes(paymentStatus)) {
    return res.status(400).json({ error: 'paymentStatus must be Paid or Not Paid' });
  }

  const parsedDuration =
    duration === undefined || duration === '' ? { value: undefined } : parseNonNegativeInt(duration);
  const parsedFee = parseNonNegativeInt(fee);
  const parsedPenalty = parseNonNegativeInt(penaltyFee);
  if (parsedDuration.error || parsedFee.error || parsedPenalty.error) {
    return res.status(400).json({ error: 'Duration, fee, and penalty must be non-negative integers' });
  }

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
        duration: parsedDuration.value,
        fee: parsedFee.value,
        paymentStatus: paymentStatus || undefined,
        violationType: violationType === undefined ? undefined : (violationType || null),
        penaltyFee: parsedPenalty.value,
      },
    });
    res.json(updatedReservation);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update reservation' });
  }
};

// @desc    Delete a reservation
// @route   DELETE /api/reservation-history/:id
// @access  Private (owner when settled/clean, or admin)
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
    if (req.user.role !== 'admin') {
      if (existing.paymentStatus !== 'Paid') {
        return res.status(403).json({
          message: 'Unpaid reservation records cannot be deleted before payment.',
        });
      }
      if (existing.violationType) {
        return res.status(403).json({
          message: 'Reservation records with recorded violations can only be removed by an admin.',
        });
      }
    }

    await prisma.reservationHistory.delete({
      where: { id },
    });
    res.json({ message: 'Reservation deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete reservation' });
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