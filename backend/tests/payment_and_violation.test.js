const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const makeRes = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  },
});

test('reportViolation keeps fee aligned with penalty and updatePaymentStatus validates sandbox payment', async () => {
  const histories = [
    {
      id: 'h1',
      userId: 'u1',
      slotId: 's1',
      slotLocation: 'A-01',
      vehiclePlate: 'ABC-123',
      vehicleModel: 'Corolla',
      vehicleType: 'car',
      reservedStart: new Date('2026-12-05T10:00:00Z'),
      reservedEnd: new Date('2026-12-05T11:00:00Z'),
      checkInTime: new Date('2026-12-05T10:00:00Z'),
      checkOutTime: new Date('2026-12-05T11:00:00Z'),
      duration: 60,
      fee: 140, // 120 parking + 20 online
      penaltyFee: 0,
      violationType: null,
      paymentStatus: 'Not Paid',
      user: { id: 'u1', name: 'Alice', email: 'alice@example.com', contact: '017' },
    },
  ];
  const invoices = [];

  const mockPrisma = {
    reservationHistory: {
      findUnique: async ({ where }) => histories.find((h) => h.id === where.id) || null,
      update: async ({ where, data }) => {
        const h = histories.find((item) => item.id === where.id);
        Object.assign(h, data);
        return h;
      },
    },
    paymentInvoice: {
      findUnique: async ({ where }) =>
        invoices.find((inv) => inv.reservationHistoryId === where.reservationHistoryId) || null,
      create: async ({ data }) => {
        const created = { id: `inv${invoices.length + 1}`, ...data };
        invoices.push(created);
        return created;
      },
    },
  };

  const clientPath = path.resolve(__dirname, '../prisma/client.js');
  const invCtrlPath = path.resolve(__dirname, '../controllers/paymentInvoiceController.js');
  const histCtrlPath = path.resolve(__dirname, '../controllers/reservationHistoryController.js');

  [invCtrlPath, histCtrlPath].forEach((p) => delete require.cache[p]);
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: mockPrisma };

  const historyController = require(histCtrlPath);

  // 1. Report violation adds penaltyFee into fee total
  let res = makeRes();
  await historyController.reportViolation(
    { params: { id: 'h1' }, body: { violationType: 'Improper Parking', penaltyFee: 50 } },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.penaltyFee, 50);
  assert.equal(res.body.fee, 190);
  assert.equal(res.body.paymentStatus, 'Not Paid');

  // 2. Invalid card details rejected with 400
  res = makeRes();
  await historyController.updatePaymentStatus(
    {
      params: { id: 'h1' },
      user: { id: 'u1', role: 'user' },
      body: {
        paymentStatus: 'Paid',
        paymentMethod: 'Card',
        paymentDetails: { cardNumber: '123', expiry: '99/99', cvc: '1' },
      },
    },
    res
  );
  assert.equal(res.statusCode, 400);

  // 3. Valid sandbox card payment creates invoice with transactionId and masked card
  res = makeRes();
  await historyController.updatePaymentStatus(
    {
      params: { id: 'h1' },
      user: { id: 'u1', role: 'user' },
      body: {
        paymentStatus: 'Paid',
        paymentMethod: 'Card',
        paymentDetails: { cardNumber: '4242 4242 4242 4242', expiry: '12/29', cvc: '424' },
      },
    },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.paymentStatus, 'Paid');
  assert.ok(res.body.invoice);
  assert.equal(res.body.invoice.totalAmount, 190);
  assert.equal(res.body.invoice.paymentMethod, 'Card');
  assert.equal(res.body.invoice.paymentAccount, '**** **** **** 4242');
  assert.match(res.body.invoice.transactionId, /^TXN-/);

  // 4. Duplicate payment request returns existing invoice without creating a second invoice
  res = makeRes();
  await historyController.updatePaymentStatus(
    {
      params: { id: 'h1' },
      user: { id: 'u1', role: 'user' },
      body: { paymentStatus: 'Paid', paymentMethod: 'Gate Wallet' },
    },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(invoices.length, 1);

  [clientPath, invCtrlPath, histCtrlPath].forEach((p) => delete require.cache[p]);
});
