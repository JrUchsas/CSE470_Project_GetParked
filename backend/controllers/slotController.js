const prisma = require('../prisma/client');
const { releaseOrPromoteSlot, notifyWaitlistForSlot } = require('../utils/slotLifecycle');

const SLOT_INCLUDE = {
  user: true,
  vehicle: true,
  bookings: {
    where: {
      status: { in: ['ACTIVE', 'SCHEDULED'] },
    },
    include: {
      user: { select: { id: true, name: true } },
      vehicle: { select: { id: true, licensePlate: true, model: true, type: true } },
    },
    orderBy: { bookingStart: 'asc' },
  },
};

const hasWindowOverlap = (startA, endA, startB, endB) => {
  if (!startA || !endA || !startB || !endB) return false;
  return new Date(startA) < new Date(endB) && new Date(endA) > new Date(startB);
};

// @desc    Fetch all slots
// @route   GET /api/slots
// @access  Public
const getSlots = async (req, res) => {
  try {
    const slots = await prisma.slot.findMany({
      orderBy: { location: 'asc' },
      include: SLOT_INCLUDE,
    });
    res.json(slots);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// @desc    Create a slot
// @route   POST /api/slots
// @access  Private/Admin
const createSlot = async (req, res) => {
  const { location, vehicleType, type } = req.body;
  const slotType = vehicleType || type;

  if (!location || !location.trim()) {
    return res.status(400).json({ message: 'Location is required' });
  }

  try {
    const trimmedLocation = location.trim();
    const slotExists = await prisma.slot.findUnique({
      where: { location: trimmedLocation },
    });

    if (slotExists) {
      return res.status(400).json({ message: 'Slot location already exists' });
    }

    const newSlot = await prisma.slot.create({
      data: {
        location: trimmedLocation,
        status: 'Available',
        type: slotType ? slotType.trim().toLowerCase() : null,
      },
      include: SLOT_INCLUDE,
    });
    await notifyWaitlistForSlot(newSlot);
    res.status(201).json(newSlot);
  } catch (error) {
    res.status(500).json({ message: 'Server Error', error: error.message });
  }
};

// @desc    Update a slot (reserve, cancel, or admin metadata update)
// @route   PUT /api/slots/:id
// @access  Private
const updateSlot = async (req, res) => {
  const { id } = req.params;
  const { location, status, reservedBy, bookingStart, bookingEnd, type, vehicleId } = req.body;
  const requester = req.user;

  try {
    const existingSlot = await prisma.slot.findUnique({
      where: { id },
      include: {
        bookings: {
          where: { status: { in: ['ACTIVE', 'SCHEDULED'] } },
        },
      },
    });

    if (!existingSlot) {
      return res.status(404).json({ message: 'Slot not found' });
    }

    // Reserving an Available slot
    if (status === 'Reserved' && reservedBy) {
      if (requester.role !== 'admin' && reservedBy !== requester.id) {
        return res.status(403).json({ message: 'Not authorized to reserve for another user.' });
      }

      if (!bookingStart || !bookingEnd || !vehicleId) {
        return res.status(400).json({
          message: 'Vehicle, start time, and end time are required to reserve a bay.',
        });
      }

      const start = new Date(bookingStart);
      const end = new Date(bookingEnd);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        return res.status(400).json({ message: 'Booking end time must be after start time.' });
      }

      const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
      if (!vehicle) {
        return res.status(404).json({ message: 'Selected vehicle not found.' });
      }

      if (requester.role !== 'admin' && vehicle.ownerId !== requester.id) {
        return res.status(403).json({ message: 'Selected vehicle does not belong to you.' });
      }

      if (
        existingSlot.type &&
        vehicle.type &&
        existingSlot.type.toLowerCase() !== vehicle.type.toLowerCase()
      ) {
        return res.status(400).json({ message: 'Vehicle type does not match this bay type.' });
      }

      const conflict = (existingSlot.bookings || []).find((b) =>
        hasWindowOverlap(start, end, b.bookingStart, b.bookingEnd)
      );
      if (conflict) {
        return res.status(409).json({
          message: 'Requested time window overlaps an existing scheduled booking on this bay.',
        });
      }

      const atomicReserve = await prisma.slot.updateMany({
        where: { id, status: 'Available' },
        data: {
          status: 'Reserved',
          reservedBy,
          bookingStart: start,
          bookingEnd: end,
          vehicleId,
        },
      });

      if (atomicReserve.count === 0) {
        return res.status(409).json({
          message: 'This bay was just reserved by another driver. Please pick another bay.',
        });
      }

      await prisma.booking.create({
        data: {
          slotId: id,
          userId: reservedBy,
          vehicleId,
          bookingStart: start,
          bookingEnd: end,
          status: 'ACTIVE',
        },
      });

      const updatedSlot = await prisma.slot.findUnique({
        where: { id },
        include: SLOT_INCLUDE,
      });
      return res.json(updatedSlot);
    }

    // Releasing / cancelling an active reservation
    if (status === 'Available' || reservedBy === null) {
      if (existingSlot.status === 'Occupied' && requester.role !== 'admin') {
        return res.status(400).json({ message: 'Cannot cancel an occupied bay before check-out.' });
      }

      if (
        existingSlot.reservedBy &&
        requester.role !== 'admin' &&
        existingSlot.reservedBy !== requester.id
      ) {
        return res.status(403).json({ message: 'Not authorized to cancel this reservation.' });
      }

      await prisma.booking.updateMany({
        where: { slotId: id, status: 'ACTIVE' },
        data: { status: 'CANCELLED' },
      });

      await prisma.shareRequest.updateMany({
        where: { slotId: id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      await releaseOrPromoteSlot(id);

      const updatedSlot = await prisma.slot.findUnique({
        where: { id },
        include: SLOT_INCLUDE,
      });
      return res.json(updatedSlot);
    }

    // Admin slot metadata / reservation edit
    if (requester.role !== 'admin') {
      return res.status(403).json({ message: 'Forbidden, admin access required' });
    }

    const updatedSlot = await prisma.slot.update({
      where: { id },
      data: {
        ...(location && { location: location.trim() }),
        ...(status && { status }),
        ...(type && { type: type.trim().toLowerCase() }),
        reservedBy: reservedBy === undefined ? undefined : (reservedBy || null),
        bookingStart: bookingStart === undefined ? undefined : (bookingStart ? new Date(bookingStart) : null),
        bookingEnd: bookingEnd === undefined ? undefined : (bookingEnd ? new Date(bookingEnd) : null),
        vehicleId: vehicleId === undefined ? undefined : (vehicleId || null),
      },
      include: SLOT_INCLUDE,
    });

    if (updatedSlot.status === 'Available') {
      await notifyWaitlistForSlot(updatedSlot);
    }

    res.json(updatedSlot);
  } catch (error) {
    res.status(500).json({ message: 'Failed to update slot', error: error.message });
  }
};

// @desc    Delete a slot
// @route   DELETE /api/slots/:id
// @access  Private/Admin
const deleteSlot = async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.slot.delete({ where: { id } });
    res.json({ message: 'Slot removed' });
  } catch (error) {
    res.status(500).json({ message: 'Could not delete slot', error: error.message });
  }
};

// @desc    Schedule a non-overlapping future booking on a bay
// @route   POST /api/slots/:id/bookings
// @access  Private
const createScheduledBooking = async (req, res) => {
  const { id: slotId } = req.params;
  const { vehicleId, bookingStart, bookingEnd } = req.body;
  const userId = req.user.id;

  if (!vehicleId || !bookingStart || !bookingEnd) {
    return res.status(400).json({ message: 'Vehicle, start time, and end time are required.' });
  }

  const start = new Date(bookingStart);
  const end = new Date(bookingEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return res.status(400).json({ message: 'End time must be after start time.' });
  }

  try {
    const slot = await prisma.slot.findUnique({
      where: { id: slotId },
      include: {
        bookings: {
          where: { status: { in: ['ACTIVE', 'SCHEDULED'] } },
        },
      },
    });

    if (!slot) {
      return res.status(404).json({ message: 'Bay not found.' });
    }

    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle || (req.user.role !== 'admin' && vehicle.ownerId !== userId)) {
      return res.status(403).json({ message: 'Selected vehicle does not belong to you.' });
    }

    if (slot.type && vehicle.type && slot.type.toLowerCase() !== vehicle.type.toLowerCase()) {
      return res.status(400).json({ message: 'Vehicle type does not match this bay type.' });
    }

    // Check overlap with current slot reservation and all active/scheduled bookings
    if (
      slot.status !== 'Available' &&
      slot.bookingStart &&
      slot.bookingEnd &&
      hasWindowOverlap(start, end, slot.bookingStart, slot.bookingEnd)
    ) {
      return res.status(409).json({
        message: 'Requested time overlaps the current reservation on this bay. Use Share slot to request taking over instead.',
      });
    }

    const conflictingBooking = (slot.bookings || []).find((b) =>
      hasWindowOverlap(start, end, b.bookingStart, b.bookingEnd)
    );
    if (conflictingBooking) {
      return res.status(409).json({
        message: 'Requested time overlaps an already scheduled booking on this bay.',
      });
    }

    const booking = await prisma.booking.create({
      data: {
        slotId,
        userId,
        vehicleId,
        bookingStart: start,
        bookingEnd: end,
        status: 'SCHEDULED',
      },
      include: {
        slot: { select: { id: true, location: true, type: true } },
        vehicle: { select: { id: true, licensePlate: true, model: true, type: true } },
      },
    });

    res.status(201).json(booking);
  } catch (error) {
    res.status(500).json({ message: 'Failed to schedule booking.' });
  }
};

// @desc    Get current user's active & scheduled bookings
// @route   GET /api/slots/bookings/my
// @access  Private
const getMyBookings = async (req, res) => {
  try {
    const bookings = await prisma.booking.findMany({
      where: {
        userId: req.user.id,
        status: { in: ['ACTIVE', 'SCHEDULED'] },
      },
      include: {
        slot: { select: { id: true, location: true, type: true, status: true } },
        vehicle: { select: { id: true, licensePlate: true, model: true, type: true } },
      },
      orderBy: { bookingStart: 'asc' },
    });
    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load bookings.' });
  }
};

// @desc    Cancel a scheduled future booking
// @route   DELETE /api/slots/bookings/:bookingId
// @access  Private
const cancelScheduledBooking = async (req, res) => {
  const { bookingId } = req.params;
  try {
    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found.' });
    }
    if (req.user.role !== 'admin' && booking.userId !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to cancel this booking.' });
    }
    if (booking.status !== 'SCHEDULED') {
      return res.status(400).json({ message: 'Only scheduled upcoming bookings can be cancelled here.' });
    }

    await prisma.booking.update({
      where: { id: bookingId },
      data: { status: 'CANCELLED' },
    });

    res.json({ message: 'Scheduled booking cancelled.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to cancel scheduled booking.' });
  }
};

module.exports = {
  getSlots,
  createSlot,
  updateSlot,
  deleteSlot,
  createScheduledBooking,
  getMyBookings,
  cancelScheduledBooking,
};
