const prisma = require('../prisma/client');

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

const DEFAULT_PRICING_CONFIG = {
  carRate: 120,
  suvRate: 120,
  vanRate: 140,
  minibusRate: 140,
  bikeRate: 100,
  onlineReservationFee: ONLINE_RESERVATION_FEE,
  overstayPenaltyPerMin: OVERSTAY_PENALTY_PER_MINUTE,
};

const getActivePricingConfig = async () => {
  try {
    if (!prisma?.pricingConfig?.findUnique) {
      return { ...DEFAULT_PRICING_CONFIG };
    }
    const config = await prisma.pricingConfig.findUnique({
      where: { key: 'default' },
    });
    if (!config) {
      return { ...DEFAULT_PRICING_CONFIG };
    }
    return {
      carRate: config.carRate ?? DEFAULT_PRICING_CONFIG.carRate,
      suvRate: config.suvRate ?? DEFAULT_PRICING_CONFIG.suvRate,
      vanRate: config.vanRate ?? DEFAULT_PRICING_CONFIG.vanRate,
      minibusRate: config.minibusRate ?? DEFAULT_PRICING_CONFIG.minibusRate,
      bikeRate: config.bikeRate ?? DEFAULT_PRICING_CONFIG.bikeRate,
      onlineReservationFee:
        config.onlineReservationFee ?? DEFAULT_PRICING_CONFIG.onlineReservationFee,
      overstayPenaltyPerMin:
        config.overstayPenaltyPerMin ?? DEFAULT_PRICING_CONFIG.overstayPenaltyPerMin,
    };
  } catch (err) {
    return { ...DEFAULT_PRICING_CONFIG };
  }
};

const updatePricingConfig = async (updates) => {
  const toInt = (val, fallback) => {
    if (val === undefined || val === null || val === '') return fallback;
    const parsed = parseInt(val, 10);
    return Number.isNaN(parsed) || parsed < 0 ? fallback : parsed;
  };

  const current = await getActivePricingConfig();
  const payload = {
    carRate: toInt(updates.carRate, current.carRate),
    suvRate: toInt(updates.suvRate, current.suvRate),
    vanRate: toInt(updates.vanRate, current.vanRate),
    minibusRate: toInt(updates.minibusRate, current.minibusRate),
    bikeRate: toInt(updates.bikeRate, current.bikeRate),
    onlineReservationFee: toInt(updates.onlineReservationFee, current.onlineReservationFee),
    overstayPenaltyPerMin: toInt(updates.overstayPenaltyPerMin, current.overstayPenaltyPerMin),
  };

  return prisma.pricingConfig.upsert({
    where: { key: 'default' },
    update: payload,
    create: { key: 'default', ...payload },
  });
};

const getHourlyRate = (vehicleTypeRaw, config = DEFAULT_PRICING_CONFIG) => {
  const key = (vehicleTypeRaw || '').trim().toLowerCase();
  if (key === 'car') return config.carRate ?? HOURLY_RATES.car;
  if (key === 'suv') return config.suvRate ?? HOURLY_RATES.suv;
  if (key === 'van') return config.vanRate ?? HOURLY_RATES.van;
  if (key === 'minibus') return config.minibusRate ?? HOURLY_RATES.minibus;
  if (key === 'bike' || key === 'motorcycle') return config.bikeRate ?? HOURLY_RATES.bike;
  return 0;
};

const calculateParkingCharges = (
  vehicleTypeRaw,
  checkInTimeRaw,
  checkOutTimeRaw,
  bookingEndRaw,
  config = DEFAULT_PRICING_CONFIG
) => {
  const checkInTime = new Date(checkInTimeRaw);
  const checkOutTime = new Date(checkOutTimeRaw);
  const durationMinutes = Math.max(
    1,
    Math.ceil((checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60))
  );

  const onlineReservationFee =
    config.onlineReservationFee ?? ONLINE_RESERVATION_FEE;
  const penaltyPerMin =
    config.overstayPenaltyPerMin ?? OVERSTAY_PENALTY_PER_MINUTE;

  const hourlyRate = getHourlyRate(vehicleTypeRaw, config);
  const parkingFee = Math.round((hourlyRate / 60) * durationMinutes);
  let finalCalculatedFee = parkingFee + onlineReservationFee;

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
        penaltyFee = Math.round(overstayMinutes * penaltyPerMin);
        finalCalculatedFee += penaltyFee;
      }
    }
  }

  return {
    durationMinutes,
    hourlyRate,
    parkingFee,
    onlineReservationFee,
    finalCalculatedFee,
    violationType,
    penaltyFee,
  };
};

const calculateInvoiceBreakdown = (
  reservationHistory,
  config = DEFAULT_PRICING_CONFIG
) => {
  const hourlyRate = getHourlyRate(reservationHistory.vehicleType, config);
  const durationMinutes = reservationHistory.duration || 0;
  const parkingFee = Math.round((hourlyRate / 60) * durationMinutes);
  const onlineReservationFee =
    config.onlineReservationFee ?? ONLINE_RESERVATION_FEE;
  const penaltyFee = reservationHistory.penaltyFee || 0;
  const totalAmount = parkingFee + onlineReservationFee + penaltyFee;

  return {
    hourlyRate,
    parkingFee,
    onlineReservationFee,
    penaltyFee,
    totalAmount,
  };
};

module.exports = {
  HOURLY_RATES,
  ONLINE_RESERVATION_FEE,
  OVERSTAY_PENALTY_PER_MINUTE,
  DEFAULT_PRICING_CONFIG,
  getActivePricingConfig,
  updatePricingConfig,
  getHourlyRate,
  calculateParkingCharges,
  calculateInvoiceBreakdown,
};
