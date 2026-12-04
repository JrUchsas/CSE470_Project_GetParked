const cron = require('node-cron');
const prisma = require('../prisma/client');
const { releaseOrPromoteSlot } = require('../utils/slotLifecycle');

const checkOverstayedReservations = async () => {
  const overstayedReservations = await prisma.reservationHistory.findMany({
    where: {
      checkInTime: { not: null },
      reservedEnd: { lt: new Date() },
      AND: [
        { OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }] },
        { OR: [{ violationType: null }, { violationType: { isSet: false } }] },
      ],
    },
  });

  if (overstayedReservations.length > 0) {
    await Promise.all(
      overstayedReservations.map((reservation) =>
        prisma.reservationHistory.update({
          where: { id: reservation.id },
          data: { violationType: 'Overstay', paymentStatus: 'Not Paid' },
        })
      )
    );
  }

  return overstayedReservations.length;
};

/**
 * Releases Reserved bays whose booking window ended without a check-in,
 * promoting the next scheduled booking or freeing the bay for waitlist alerts.
 */
const releaseExpiredReservations = async () => {
  const now = new Date();
  const expiredSlots = await prisma.slot.findMany({
    where: {
      status: 'Reserved',
      bookingEnd: { lt: now },
    },
  });

  let releasedCount = 0;
  for (const slot of expiredSlots) {
    const activeSession = await prisma.parkingSession.findFirst({
      where: {
        slotId: slot.id,
        OR: [{ checkOutTime: null }, { checkOutTime: { isSet: false } }],
      },
    });
    if (activeSession) continue;

    await prisma.booking.updateMany({
      where: {
        slotId: slot.id,
        status: 'ACTIVE',
      },
      data: { status: 'CANCELLED' },
    });

    await prisma.shareRequest.updateMany({
      where: {
        slotId: slot.id,
        status: 'PENDING',
      },
      data: { status: 'CANCELLED' },
    });

    await releaseOrPromoteSlot(slot.id);
    releasedCount += 1;
  }

  return releasedCount;
};

// Local development hourly scheduler; on Vercel this runs via Vercel Schedules (/api/cron/overstay).
const startScheduler = () => {
  cron.schedule('0 * * * *', async () => {
    try {
      await checkOverstayedReservations();
      await releaseExpiredReservations();
    } catch (error) {
      console.error('Error running scheduled maintenance:', error);
    }
  });
};

module.exports = {
  checkOverstayedReservations,
  releaseExpiredReservations,
  startScheduler,
};
