const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ONLINE_RESERVATION_FEE,
  getHourlyRate,
  calculateParkingCharges,
  calculateInvoiceBreakdown,
} = require('../utils/pricing');

test('getHourlyRate resolves all supported vehicle types including motorcycle', () => {
  assert.equal(getHourlyRate('car'), 120);
  assert.equal(getHourlyRate('SUV'), 120);
  assert.equal(getHourlyRate('van'), 140);
  assert.equal(getHourlyRate('Minibus'), 140);
  assert.equal(getHourlyRate('bike'), 100);
  assert.equal(getHourlyRate('Motorcycle'), 100);
  assert.equal(getHourlyRate('unknown'), 0);
});

test('calculateParkingCharges enforces minimum 1 minute and calculates overstay penalty', () => {
  const checkIn = new Date('2026-12-05T10:00:00Z');
  const checkOut = new Date('2026-12-05T11:30:00Z'); // 90 mins
  const bookingEnd = new Date('2026-12-05T11:00:00Z'); // 30 mins overstay

  const result = calculateParkingCharges('car', checkIn, checkOut, bookingEnd);
  assert.equal(result.durationMinutes, 90);
  assert.equal(result.hourlyRate, 120);
  assert.equal(result.parkingFee, 180);
  assert.equal(result.onlineReservationFee, ONLINE_RESERVATION_FEE);
  assert.equal(result.violationType, 'Overstay');
  assert.equal(result.penaltyFee, 30);
  assert.equal(result.finalCalculatedFee, 180 + ONLINE_RESERVATION_FEE + 30);
});

test('calculateInvoiceBreakdown matches totalAmount with parking, reservation, and penalty fees', () => {
  const breakdown = calculateInvoiceBreakdown({
    vehicleType: 'van',
    duration: 60,
    penaltyFee: 15,
  });

  assert.equal(breakdown.hourlyRate, 140);
  assert.equal(breakdown.parkingFee, 140);
  assert.equal(breakdown.onlineReservationFee, 20);
  assert.equal(breakdown.penaltyFee, 15);
  assert.equal(breakdown.totalAmount, 175);
});
