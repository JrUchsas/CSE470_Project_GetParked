const cron = require('node-cron');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const checkOverstayedReservations = async () => {
  const overstayedReservations = await prisma.reservationHistory.findMany({
    where: {
      checkInTime: { not: null },
      reservedEnd: { lt: new Date() }, // Booking period has ended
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
          data: { violationType: 'Overstay', paymentStatus: 'Pending' },
        })
      )
    );
  }

  return overstayedReservations.length;
};

// Local development hourly scheduler; on Vercel this runs via Vercel Schedules (/api/cron/overstay).
const startScheduler = () => {
  cron.schedule('0 * * * *', async () => {
    try {
      await checkOverstayedReservations();
    } catch (error) {
      console.error('Error checking overstayed reservations:', error);
    }
  });
};

module.exports = {
  checkOverstayedReservations,
  startScheduler,
};


