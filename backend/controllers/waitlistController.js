const prisma = require('../prisma/client');

const findMatchingAvailableSlot = async (normalizedType, slotId = null) => {
  const availableSlots = await prisma.slot.findMany({
    where: { status: 'Available' },
    orderBy: { location: 'asc' },
  });

  if (slotId) {
    return availableSlots.find((s) => s.id === slotId) || null;
  }

  return (
    availableSlots.find(
      (s) => !s.type || s.type.trim().toLowerCase() === normalizedType
    ) || null
  );
};

// @desc    Create a bay availability waitlist alert
// @route   POST /api/waitlist
// @access  Private
const createWaitlistAlert = async (req, res) => {
  const userId = req.user.id;
  const { vehicleType, slotId } = req.body;

  if (!vehicleType || !vehicleType.trim()) {
    return res.status(400).json({ message: 'Vehicle type is required.' });
  }

  const normalizedType = vehicleType.trim().toLowerCase();

  try {
    if (slotId) {
      const slot = await prisma.slot.findUnique({ where: { id: slotId } });
      if (!slot) {
        return res.status(404).json({ message: 'Slot not found.' });
      }
      if (slot.status === 'Available') {
        return res.status(400).json({ message: 'This bay is already available.' });
      }
    }

    const existingAlerts = await prisma.waitlistAlert.findMany({
      where: {
        userId,
        status: { in: ['ACTIVE', 'NOTIFIED'] },
      },
    });

    const duplicate = existingAlerts.find(
      (a) =>
        (a.vehicleType || '').toLowerCase() === normalizedType &&
        (a.slotId || null) === (slotId || null)
    );

    if (duplicate) {
      // If an ACTIVE alert now has a matching available bay, promote it immediately
      if (duplicate.status === 'ACTIVE') {
        const availableMatch = await findMatchingAvailableSlot(normalizedType, slotId || null);
        if (availableMatch) {
          const updated = await prisma.waitlistAlert.update({
            where: { id: duplicate.id },
            data: {
              status: 'NOTIFIED',
              notifiedSlotLocation: availableMatch.location,
              notifiedAt: new Date(),
            },
            include: {
              slot: { select: { id: true, location: true, type: true } },
            },
          });
          return res.status(200).json(updated);
        }
      }
      return res.status(400).json({ message: 'You already have an alert for this bay type.' });
    }

    const availableMatch = await findMatchingAvailableSlot(normalizedType, slotId || null);
    const isAlreadyAvailable = Boolean(availableMatch);

    const alert = await prisma.waitlistAlert.create({
      data: {
        userId,
        vehicleType: normalizedType,
        slotId: slotId || null,
        status: isAlreadyAvailable ? 'NOTIFIED' : 'ACTIVE',
        notifiedSlotLocation: isAlreadyAvailable ? availableMatch.location : null,
        notifiedAt: isAlreadyAvailable ? new Date() : null,
      },
      include: {
        slot: { select: { id: true, location: true, type: true } },
      },
    });

    res.status(201).json(alert);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create waitlist alert.' });
  }
};

// @desc    Get current user's waitlist alerts
// @route   GET /api/waitlist/my
// @access  Private
const getMyWaitlistAlerts = async (req, res) => {
  try {
    const alerts = await prisma.waitlistAlert.findMany({
      where: {
        userId: req.user.id,
        status: { in: ['ACTIVE', 'NOTIFIED'] },
      },
      include: {
        slot: { select: { id: true, location: true, type: true, status: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const activeAlerts = alerts.filter((a) => a.status === 'ACTIVE');
    if (activeAlerts.length > 0) {
      const availableSlots = await prisma.slot.findMany({
        where: { status: 'Available' },
        orderBy: { location: 'asc' },
      });

      let promotedAny = false;
      for (const alert of activeAlerts) {
        const normalizedType = (alert.vehicleType || '').trim().toLowerCase();
        const match = alert.slotId
          ? availableSlots.find((s) => s.id === alert.slotId)
          : availableSlots.find(
              (s) => !s.type || s.type.trim().toLowerCase() === normalizedType
            );

        if (match) {
          await prisma.waitlistAlert.update({
            where: { id: alert.id },
            data: {
              status: 'NOTIFIED',
              notifiedSlotLocation: match.location,
              notifiedAt: new Date(),
            },
          });
          alert.status = 'NOTIFIED';
          alert.notifiedSlotLocation = match.location;
          alert.notifiedAt = new Date();
          promotedAny = true;
        }
      }

      if (promotedAny) {
        alerts.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
      }
    }

    res.json(alerts);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load waitlist alerts.' });
  }
};

// @desc    Delete/dismiss a waitlist alert
// @route   DELETE /api/waitlist/:id
// @access  Private
const deleteWaitlistAlert = async (req, res) => {
  const { id } = req.params;

  try {
    const existing = await prisma.waitlistAlert.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ message: 'Waitlist alert not found.' });
    }

    if (existing.userId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized to remove this alert.' });
    }

    await prisma.waitlistAlert.delete({ where: { id } });
    res.json({ message: 'Alert removed.' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete waitlist alert.' });
  }
};

module.exports = {
  createWaitlistAlert,
  getMyWaitlistAlerts,
  deleteWaitlistAlert,
};
