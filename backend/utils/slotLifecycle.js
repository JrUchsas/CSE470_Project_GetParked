const prisma = require('../prisma/client');

/**
 * Marks active waitlist alerts matching a freed slot as NOTIFIED.
 */
const notifyWaitlistForSlot = async (slot) => {
  if (!slot || !slot.id) return 0;

  const activeAlerts = await prisma.waitlistAlert.findMany({
    where: {
      status: 'ACTIVE',
      OR: [{ slotId: null }, { slotId: { isSet: false } }, { slotId: slot.id }],
    },
  });

  const slotTypeNormalized = (slot.type || '').trim().toLowerCase();
  const matchingIds = activeAlerts
    .filter((alert) => {
      if (alert.slotId && alert.slotId === slot.id) return true;
      const alertType = (alert.vehicleType || '').trim().toLowerCase();
      return !slotTypeNormalized || alertType === slotTypeNormalized;
    })
    .map((alert) => alert.id);

  if (matchingIds.length === 0) return 0;

  await prisma.waitlistAlert.updateMany({
    where: { id: { in: matchingIds } },
    data: {
      status: 'NOTIFIED',
      notifiedSlotLocation: slot.location,
      notifiedAt: new Date(),
    },
  });

  return matchingIds.length;
};

/**
 * Releases a slot after checkout/cancel/expiry, or promotes the next scheduled booking if one exists.
 */
const releaseOrPromoteSlot = async (slotId) => {
  const now = new Date();

  const nextScheduled = await prisma.booking.findFirst({
    where: {
      slotId,
      status: 'SCHEDULED',
      bookingEnd: { gt: now },
    },
    orderBy: { bookingStart: 'asc' },
  });

  if (nextScheduled) {
    await prisma.booking.update({
      where: { id: nextScheduled.id },
      data: { status: 'ACTIVE' },
    });

    const promotedSlot = await prisma.slot.update({
      where: { id: slotId },
      data: {
        status: 'Reserved',
        reservedBy: nextScheduled.userId,
        vehicleId: nextScheduled.vehicleId,
        bookingStart: nextScheduled.bookingStart,
        bookingEnd: nextScheduled.bookingEnd,
      },
      include: { user: { select: { id: true, name: true } }, vehicle: true },
    });

    return { promoted: true, slot: promotedSlot, booking: nextScheduled };
  }

  const freedSlot = await prisma.slot.update({
    where: { id: slotId },
    data: {
      status: 'Available',
      reservedBy: null,
      vehicleId: null,
      bookingStart: null,
      bookingEnd: null,
    },
    include: { user: true, vehicle: true },
  });

  await notifyWaitlistForSlot(freedSlot);

  return { promoted: false, slot: freedSlot, booking: null };
};

module.exports = {
  notifyWaitlistForSlot,
  releaseOrPromoteSlot,
};
