const crypto = require('crypto');
const prisma = require('../prisma/client');
const { releaseOrPromoteSlot, notifyWaitlistForSlot } = require('../utils/slotLifecycle');

const SLOT_INCLUDE = {
  user: { select: { id: true, name: true } },
  vehicle: {
    select: { id: true, licensePlate: true, model: true, color: true, type: true, ownerId: true },
  },
  parkingSessions: {
    where: {
      OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }],
    },
    orderBy: { checkInTime: 'desc' },
    take: 1,
  },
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

// @desc    Fetch all slots (public availability summary; full details for authenticated users)
// @route   GET /api/slots
// @access  Public / Private
const getSlots = async (req, res) => {
  try {
    if (!req.user) {
      const publicSlots = await prisma.slot.findMany({
        orderBy: { location: 'asc' },
        select: {
          id: true,
          location: true,
          address: true,
          status: true,
          type: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      return res.json(publicSlots);
    }

    const slots = await prisma.slot.findMany({
      orderBy: { location: 'asc' },
      include: SLOT_INCLUDE,
    });
    res.json(slots);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load slots' });
  }
};

// @desc    Create a slot
// @route   POST /api/slots
// @access  Private/Admin
const createSlot = async (req, res) => {
  const { location, vehicleType, type, address } = req.body;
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
        address: address && address.trim() ? address.trim() : null,
        status: 'Available',
        type: slotType ? slotType.trim().toLowerCase() : null,
      },
      include: SLOT_INCLUDE,
    });
    await notifyWaitlistForSlot(newSlot);
    res.status(201).json(newSlot);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create slot' });
  }
};

// @desc    Update a slot (reserve, cancel, maintenance, or admin metadata update)
// @route   PUT /api/slots/:id
// @access  Private
const updateSlot = async (req, res) => {
  const { id } = req.params;
  const { location, address, status, reservedBy, bookingStart, bookingEnd, type, vehicleId } =
    req.body;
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

    // Admin placing a bay into Maintenance mode
    if (status === 'Maintenance') {
      if (requester.role !== 'admin') {
        return res.status(403).json({ message: 'Forbidden, admin access required' });
      }
      if (existingSlot.status === 'Occupied') {
        return res.status(400).json({
          message: 'Cannot put an occupied bay into maintenance before check-out.',
        });
      }

      await prisma.booking.updateMany({
        where: { slotId: id, status: { in: ['ACTIVE', 'SCHEDULED'] } },
        data: { status: 'CANCELLED' },
      });

      await prisma.shareRequest.updateMany({
        where: { slotId: id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });

      const maintenanceSlot = await prisma.slot.update({
        where: { id },
        data: {
          ...(location && { location: location.trim() }),
          ...(address !== undefined && {
            address: address && address.trim() ? address.trim() : null,
          }),
          ...(type && { type: type.trim().toLowerCase() }),
          status: 'Maintenance',
          reservedBy: null,
          vehicleId: null,
          bookingStart: null,
          bookingEnd: null,
        },
        include: SLOT_INCLUDE,
      });

      return res.json(maintenanceSlot);
    }

    // Reserving an Available slot
    if (status === 'Reserved' && reservedBy) {
      if (existingSlot.status === 'Maintenance') {
        return res.status(400).json({ message: 'This bay is currently closed for maintenance.' });
      }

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

    // Releasing / cancelling an active reservation (or restoring from Maintenance to Available)
    const isReleasingReservation =
      (status === 'Available' && existingSlot.status !== 'Available') || reservedBy === null;

    if (isReleasingReservation) {
      if (existingSlot.status === 'Occupied' && requester.role !== 'admin') {
        return res.status(400).json({ message: 'Cannot cancel an occupied bay before check-out.' });
      }

      if (
        existingSlot.status === 'Maintenance' &&
        requester.role !== 'admin'
      ) {
        return res.status(403).json({ message: 'Only admins can reopen a maintenance bay.' });
      }

      if (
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

      const adminMetaUpdates =
        requester.role === 'admin'
          ? {
              ...(location && { location: location.trim() }),
              ...(address !== undefined && {
                address: address && address.trim() ? address.trim() : null,
              }),
              ...(type && { type: type.trim().toLowerCase() }),
            }
          : {};

      if (existingSlot.status === 'Maintenance') {
        await prisma.slot.update({
          where: { id },
          data: {
            ...adminMetaUpdates,
            status: 'Available',
            reservedBy: null,
            vehicleId: null,
            bookingStart: null,
            bookingEnd: null,
          },
        });
        const reopened = await prisma.slot.findUnique({
          where: { id },
          include: SLOT_INCLUDE,
        });
        await notifyWaitlistForSlot(reopened);
        return res.json(reopened);
      }

      if (Object.keys(adminMetaUpdates).length > 0) {
        await prisma.slot.update({
          where: { id },
          data: adminMetaUpdates,
        });
      }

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

    if (location && location.trim() !== existingSlot.location) {
      const duplicateLocation = await prisma.slot.findUnique({
        where: { location: location.trim() },
      });
      if (duplicateLocation && duplicateLocation.id !== id) {
        return res.status(400).json({ message: 'A bay with this code already exists.' });
      }
    }

    const updatedSlot = await prisma.slot.update({
      where: { id },
      data: {
        ...(location && { location: location.trim() }),
        ...(address !== undefined && {
          address: address && address.trim() ? address.trim() : null,
        }),
        ...(status && { status }),
        ...(type && { type: type.trim().toLowerCase() }),
        reservedBy: reservedBy === undefined ? undefined : (reservedBy || null),
        bookingStart:
          bookingStart === undefined ? undefined : bookingStart ? new Date(bookingStart) : null,
        bookingEnd:
          bookingEnd === undefined ? undefined : bookingEnd ? new Date(bookingEnd) : null,
        vehicleId: vehicleId === undefined ? undefined : (vehicleId || null),
      },
      include: SLOT_INCLUDE,
    });

    if (
      updatedSlot.status === 'Available' &&
      (existingSlot.status !== 'Available' ||
        (type && type.trim().toLowerCase() !== (existingSlot.type || '').toLowerCase()))
    ) {
      await notifyWaitlistForSlot(updatedSlot);
    }

    res.json(updatedSlot);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'A bay with this code already exists.' });
    }
    res.status(500).json({ message: 'Failed to update slot' });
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
    res.status(500).json({ message: 'Could not delete slot' });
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
    if (slot.status === 'Maintenance') {
      return res.status(400).json({ message: 'This bay is currently closed for maintenance.' });
    }

    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle || (req.user.role !== 'admin' && vehicle.ownerId !== userId)) {
      return res.status(403).json({ message: 'Selected vehicle does not belong to you.' });
    }

    if (slot.type && vehicle.type && slot.type.toLowerCase() !== vehicle.type.toLowerCase()) {
      return res.status(400).json({ message: 'Vehicle type does not match this bay type.' });
    }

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

// @desc    Create recurring commuter bookings on a bay
// @route   POST /api/slots/:id/recurring-bookings
// @access  Private
const createRecurringBookings = async (req, res) => {
  const { id: slotId } = req.params;
  const { vehicleId, startDate, startTime, endTime, daysOfWeek, weeks = 2 } = req.body;
  const userId = req.user.id;

  if (!vehicleId || !startDate || !startTime || !endTime) {
    return res.status(400).json({
      message: 'Vehicle, start date, start time, and end time are required.',
    });
  }

  const parsedDays = Array.isArray(daysOfWeek)
    ? daysOfWeek.map((d) => Number(d)).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    : [];
  if (parsedDays.length === 0) {
    return res.status(400).json({ message: 'Select at least one weekday for recurring bookings.' });
  }

  const parsedWeeks = Math.min(8, Math.max(1, parseInt(weeks, 10) || 1));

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
    if (slot.status === 'Maintenance') {
      return res.status(400).json({ message: 'This bay is currently closed for maintenance.' });
    }

    const vehicle = await prisma.vehicle.findUnique({ where: { id: vehicleId } });
    if (!vehicle || (req.user.role !== 'admin' && vehicle.ownerId !== userId)) {
      return res.status(403).json({ message: 'Selected vehicle does not belong to you.' });
    }

    if (slot.type && vehicle.type && slot.type.toLowerCase() !== vehicle.type.toLowerCase()) {
      return res.status(400).json({ message: 'Vehicle type does not match this bay type.' });
    }

    const [startHour, startMin] = String(startTime).split(':').map(Number);
    const [endHour, endMin] = String(endTime).split(':').map(Number);
    if (
      Number.isNaN(startHour) ||
      Number.isNaN(startMin) ||
      Number.isNaN(endHour) ||
      Number.isNaN(endMin) ||
      endHour * 60 + endMin <= startHour * 60 + startMin
    ) {
      return res.status(400).json({ message: 'Daily end time must be after daily start time.' });
    }

    const baseDate = new Date(`${startDate}T00:00:00`);
    if (Number.isNaN(baseDate.getTime())) {
      return res.status(400).json({ message: 'Invalid start date.' });
    }

    const now = new Date();
    const totalDays = parsedWeeks * 7;
    const candidates = [];
    for (let offset = 0; offset < totalDays; offset += 1) {
      const dayDate = new Date(baseDate);
      dayDate.setDate(baseDate.getDate() + offset);
      if (!parsedDays.includes(dayDate.getDay())) continue;

      const occStart = new Date(dayDate);
      occStart.setHours(startHour, startMin, 0, 0);
      const occEnd = new Date(dayDate);
      occEnd.setHours(endHour, endMin, 0, 0);

      if (occEnd <= now) continue;
      candidates.push({ occStart, occEnd });
    }

    if (candidates.length === 0) {
      return res.status(400).json({ message: 'No upcoming dates matched your selected weekdays.' });
    }

    const recurrenceGroupId = `REC-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const createdBookings = [];
    const skippedDates = [];
    const existingWindows = [...(slot.bookings || [])];

    if (slot.status !== 'Available' && slot.bookingStart && slot.bookingEnd) {
      existingWindows.push({ bookingStart: slot.bookingStart, bookingEnd: slot.bookingEnd });
    }

    let slotReservedForImmediate = false;
    for (const { occStart, occEnd } of candidates) {
      const hasConflict = existingWindows.some((w) =>
        hasWindowOverlap(occStart, occEnd, w.bookingStart, w.bookingEnd)
      );

      if (hasConflict) {
        skippedDates.push(occStart.toISOString().slice(0, 10));
        continue;
      }

      const startsWithin30Min =
        occStart.getTime() <= now.getTime() + 30 * 60 * 1000;
      let status = 'SCHEDULED';

      if (!slotReservedForImmediate && slot.status === 'Available' && startsWithin30Min) {
        const atomic = await prisma.slot.updateMany({
          where: { id: slotId, status: 'Available' },
          data: {
            status: 'Reserved',
            reservedBy: userId,
            vehicleId,
            bookingStart: occStart,
            bookingEnd: occEnd,
          },
        });
        if (atomic.count > 0) {
          status = 'ACTIVE';
          slotReservedForImmediate = true;
        }
      }

      const created = await prisma.booking.create({
        data: {
          slotId,
          userId,
          vehicleId,
          bookingStart: occStart,
          bookingEnd: occEnd,
          recurrenceGroupId,
          status,
        },
      });
      createdBookings.push(created);
      existingWindows.push({ bookingStart: occStart, bookingEnd: occEnd });
    }

    if (createdBookings.length === 0) {
      return res.status(409).json({
        message: 'All selected dates conflict with existing bookings on this bay.',
        skippedDates,
      });
    }

    res.status(201).json({
      createdCount: createdBookings.length,
      skippedDates,
      recurrenceGroupId,
      bookings: createdBookings,
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to schedule recurring bookings.' });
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
        slot: { select: { id: true, location: true, address: true, type: true, status: true } },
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

// @desc    Get current user's favorite bay IDs
// @route   GET /api/slots/favorites/my
// @access  Private
const getMyFavoriteSlotIds = async (req, res) => {
  try {
    const favorites = await prisma.favoriteSlot.findMany({
      where: { userId: req.user.id },
      select: { slotId: true },
    });
    res.json(favorites.map((f) => f.slotId));
  } catch (error) {
    res.status(500).json({ message: 'Failed to load favorite bays.' });
  }
};

// @desc    Toggle favorite status on a bay
// @route   POST /api/slots/:id/favorite
// @access  Private
const toggleFavoriteSlot = async (req, res) => {
  const { id: slotId } = req.params;
  const userId = req.user.id;

  try {
    const slot = await prisma.slot.findUnique({ where: { id: slotId } });
    if (!slot) {
      return res.status(404).json({ message: 'Bay not found.' });
    }

    const existing = await prisma.favoriteSlot.findFirst({
      where: { userId, slotId },
    });

    if (existing) {
      await prisma.favoriteSlot.delete({ where: { id: existing.id } });
      return res.json({ slotId, favorited: false });
    }

    await prisma.favoriteSlot.create({
      data: { userId, slotId },
    });
    res.status(201).json({ slotId, favorited: true });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update favorite bay.' });
  }
};

module.exports = {
  getSlots,
  createSlot,
  updateSlot,
  deleteSlot,
  createScheduledBooking,
  createRecurringBookings,
  getMyBookings,
  cancelScheduledBooking,
  getMyFavoriteSlotIds,
  toggleFavoriteSlot,
};
