const HOURLY_RATES = {
  car: 120,
  suv: 120,
  van: 140,
  minibus: 140,
  bike: 100,
  motorcycle: 100,
};

const ONLINE_RESERVATION_FEE = 20;
const OVERSTAY_PENALTY_PER_MINUTE = 1;

const getHourlyRate = (vehicleTypeRaw) => {
  const key = (vehicleTypeRaw || '').trim().toLowerCase();
  return HOURLY_RATES[key] ?? 0;
};

const calculateParkingCharges = (
  vehicleTypeRaw,
  checkInTimeRaw,
  checkOutTimeRaw,
  bookingEndRaw
) => {
  const checkInTime = new Date(checkInTimeRaw);
  const checkOutTime = new Date(checkOutTimeRaw);
  const durationMinutes = Math.max(
    1,
    Math.ceil((checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60))
  );

  const hourlyRate = getHourlyRate(vehicleTypeRaw);
  const parkingFee = Math.round((hourlyRate / 60) * durationMinutes);
  let finalCalculatedFee = parkingFee + ONLINE_RESERVATION_FEE;

  let violationType = null;
  let penaltyFee = 0;
  if (bookingEndRaw) {
    const bookingEnd = new Date(bookingEndRaw);
    if (!Number.isNaN(bookingEnd.getTime()) && checkOutTime > bookingEnd) {
      const overstayMinutes = Math.ceil(
        (checkOutTime.getTime() - bookingEnd.getTime()) / (1000 * 60)
      );
      if (overstayMinutes > 0) {
        violationType = 'Overstay';
        penaltyFee = Math.round(overstayMinutes * OVERSTAY_PENALTY_PER_MINUTE);
        finalCalculatedFee += penaltyFee;
      }
    }
  }

  return {
    durationMinutes,
    hourlyRate,
    parkingFee,
    onlineReservationFee: ONLINE_RESERVATION_FEE,
    finalCalculatedFee,
    violationType,
    penaltyFee,
  };
};

const calculateInvoiceBreakdown = (reservationHistory) => {
  const hourlyRate = getHourlyRate(reservationHistory.vehicleType);
  const durationMinutes = reservationHistory.duration || 0;
  const parkingFee = Math.round((hourlyRate / 60) * durationMinutes);
  const penaltyFee = reservationHistory.penaltyFee || 0;
  const totalAmount =
    parkingFee + ONLINE_RESERVATION_FEE + penaltyFee;

  return {
    hourlyRate,
    parkingFee,
    onlineReservationFee: ONLINE_RESERVATION_FEE,
    penaltyFee,
    totalAmount,
  };
};

module.exports = {
  HOURLY_RATES,
  ONLINE_RESERVATION_FEE,
  OVERSTAY_PENALTY_PER_MINUTE,
  getHourlyRate,
  calculateParkingCharges,
  calculateInvoiceBreakdown,
};
