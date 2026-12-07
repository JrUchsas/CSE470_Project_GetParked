const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const makeRes = () => {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
};

test('securityMiddleware sets defensive headers, validates ObjectIds, and enforces rate limits', async () => {
  const {
    securityHeaders,
    validateObjectIdParams,
    createRateLimiter,
  } = require('../middleware/securityMiddleware');

  // Headers
  const hdrRes = makeRes();
  let nextCalled = false;
  securityHeaders({}, hdrRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(hdrRes.headers['x-content-type-options'], 'nosniff');
  assert.equal(hdrRes.headers['x-frame-options'], 'DENY');

  // ObjectId validator
  const idCheck = validateObjectIdParams('id');
  const badRes = makeRes();
  let badNext = false;
  idCheck({ params: { id: 'not-an-object-id' } }, badRes, () => {
    badNext = true;
  });
  assert.equal(badNext, false);
  assert.equal(badRes.statusCode, 400);

  const okRes = makeRes();
  let okNext = false;
  idCheck({ params: { id: '507f1f77bcf86cd799439011' } }, okRes, () => {
    okNext = true;
  });
  assert.equal(okNext, true);

  // Rate limiter
  const limiter = createRateLimiter({ windowMs: 60000, max: 2, skip: () => false });
  for (let i = 0; i < 2; i += 1) {
    const r = makeRes();
    let passed = false;
    limiter({ ip: '10.0.0.1' }, r, () => {
      passed = true;
    });
    assert.equal(passed, true);
  }
  const blocked = makeRes();
  let blockedNext = false;
  limiter({ ip: '10.0.0.1' }, blocked, () => {
    blockedNext = true;
  });
  assert.equal(blockedNext, false);
  assert.equal(blocked.statusCode, 429);
  assert.ok(blocked.headers['retry-after']);
});

test('getSlots redacts PII when unauthenticated and projects safe user fields when authenticated', async () => {
  let capturedFindManyArgs = [];
  const samplePublicSlots = [{ id: 's1', location: 'A-01', address: 'Level 1', status: 'Reserved', type: 'car' }];
  const samplePrivateSlots = [
    {
      id: 's1',
      location: 'A-01',
      address: 'Level 1',
      status: 'Reserved',
      type: 'car',
      reservedBy: 'u1',
      user: { id: 'u1', name: 'Alice' },
    },
  ];

  const mockPrisma = {
    slot: {
      findMany: async (args) => {
        capturedFindManyArgs.push(args);
        return args.select ? samplePublicSlots : samplePrivateSlots;
      },
    },
  };

  const clientPath = path.resolve(__dirname, '../prisma/client.js');
  const slotCtrlPath = path.resolve(__dirname, '../controllers/slotController.js');
  const lifecyclePath = path.resolve(__dirname, '../utils/slotLifecycle.js');
  [slotCtrlPath, lifecyclePath].forEach((p) => delete require.cache[p]);
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: mockPrisma };

  const slotController = require(slotCtrlPath);

  // Unauthenticated caller -> strictly select without user/vehicle/bookings
  const pubRes = makeRes();
  await slotController.getSlots({ user: null }, pubRes);
  assert.equal(pubRes.statusCode, 200);
  assert.ok(capturedFindManyArgs[0].select);
  assert.equal(capturedFindManyArgs[0].include, undefined);
  assert.equal(pubRes.body[0].reservedBy, undefined);
  assert.equal(pubRes.body[0].user, undefined);

  // Authenticated caller -> include with SAFE user select (no user: true)
  const privRes = makeRes();
  await slotController.getSlots({ user: { id: 'u1', role: 'user' } }, privRes);
  assert.equal(privRes.statusCode, 200);
  assert.notEqual(capturedFindManyArgs[1].include.user, true);
  assert.deepEqual(capturedFindManyArgs[1].include.user, { select: { id: true, name: true } });

  [clientPath, slotCtrlPath, lifecyclePath].forEach((p) => delete require.cache[p]);
});

test('authController hides reset tokens for admins and enforces password length limits', async () => {
  const users = [
    {
      id: 'admin1',
      name: 'Admin',
      email: 'admin@example.com',
      role: 'admin',
      password: 'hash',
    },
  ];
  const mockPrisma = {
    user: {
      findUnique: async ({ where }) => users.find((u) => u.email === where.email) || null,
      update: async ({ where, data }) => {
        const u = users.find((x) => x.id === where.id);
        Object.assign(u, data);
        return u;
      },
    },
  };

  const clientPath = path.resolve(__dirname, '../prisma/client.js');
  const authCtrlPath = path.resolve(__dirname, '../controllers/authController.js');
  delete require.cache[authCtrlPath];
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: mockPrisma };

  const authController = require(authCtrlPath);

  // Admin reset never leaks resetToken in HTTP body
  const adminRes = makeRes();
  await authController.forgotPassword({ body: { email: 'admin@example.com' } }, adminRes);
  assert.equal(adminRes.statusCode, 200);
  assert.equal(adminRes.body.resetToken, undefined);

  // Overly long password (>128 chars) is rejected to prevent bcrypt CPU DoS
  const longPwdRes = makeRes();
  await authController.signup(
    {
      body: {
        name: 'Driver',
        email: 'driver@example.com',
        password: 'a'.repeat(129),
      },
    },
    longPwdRes
  );
  assert.equal(longPwdRes.statusCode, 400);

  [clientPath, authCtrlPath].forEach((p) => delete require.cache[p]);
});

test('reservation, feedback, parking session, and user controllers block IDOR and privilege abuse', async () => {
  const histories = [
    { id: 'h_unpaid', userId: 'u1', paymentStatus: 'Not Paid', violationType: null },
    { id: 'h_violation', userId: 'u1', paymentStatus: 'Paid', violationType: 'Overstay' },
    { id: 'h_paid_clean', userId: 'u1', paymentStatus: 'Paid', violationType: null },
  ];

  const mockPrisma = {
    reservationHistory: {
      findUnique: async ({ where }) => histories.find((h) => h.id === where.id) || null,
      delete: async ({ where }) => ({ id: where.id }),
    },
    feedback: {
      findUnique: async () => null,
      create: async ({ data }) => ({ id: 'f1', ...data }),
    },
    parkingSession: {
      findFirst: async () => ({
        id: 'ps1',
        slotId: 's1',
        vehicleId: 'v1',
        vehicle: { id: 'v1', ownerId: 'u1' },
        slot: { id: 's1', reservedBy: 'u1' },
      }),
    },
    user: {
      findUnique: async ({ where }) =>
        where.id === 'admin1' ? { id: 'admin1', name: 'Admin', email: 'a@b.com', role: 'admin' } : null,
    },
  };

  const clientPath = path.resolve(__dirname, '../prisma/client.js');
  const histCtrlPath = path.resolve(__dirname, '../controllers/reservationHistoryController.js');
  const fbCtrlPath = path.resolve(__dirname, '../controllers/feedbackController.js');
  const parkCtrlPath = path.resolve(__dirname, '../controllers/parkingController.js');
  const userCtrlPath = path.resolve(__dirname, '../controllers/userController.js');

  [histCtrlPath, fbCtrlPath, parkCtrlPath, userCtrlPath].forEach((p) => delete require.cache[p]);
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: mockPrisma };

  const historyController = require(histCtrlPath);
  const feedbackController = require(fbCtrlPath);
  const parkingController = require(parkCtrlPath);
  const userController = require(userCtrlPath);

  // Driver cannot delete unpaid or violated reservation records
  let res = makeRes();
  await historyController.deleteReservation(
    { params: { id: 'h_unpaid' }, user: { id: 'u1', role: 'user' } },
    res
  );
  assert.equal(res.statusCode, 403);

  res = makeRes();
  await historyController.deleteReservation(
    { params: { id: 'h_violation' }, user: { id: 'u1', role: 'user' } },
    res
  );
  assert.equal(res.statusCode, 403);

  // Driver cannot submit unsupported payment method or reset status to Not Paid
  res = makeRes();
  await historyController.updatePaymentStatus(
    { params: { id: 'h_unpaid' }, user: { id: 'u1', role: 'user' }, body: { paymentStatus: 'Not Paid' } },
    res
  );
  assert.equal(res.statusCode, 403);

  res = makeRes();
  await historyController.updatePaymentStatus(
    {
      params: { id: 'h_unpaid' },
      user: { id: 'u1', role: 'user' },
      body: { paymentStatus: 'Paid', paymentMethod: 'Bypass' },
    },
    res
  );
  assert.equal(res.statusCode, 400);

  // Feedback blocks invalid rating and cross-user IDOR
  res = makeRes();
  await feedbackController.createFeedback(
    { user: { id: 'u1', role: 'user' }, body: { rating: 10, reservationHistoryId: 'h_paid_clean' } },
    res
  );
  assert.equal(res.statusCode, 400);

  res = makeRes();
  await feedbackController.createFeedback(
    { user: { id: 'u2', role: 'user' }, body: { rating: 5, reservationHistoryId: 'h_paid_clean' } },
    res
  );
  assert.equal(res.statusCode, 403);

  // Parking session by slot blocks cross-user IDOR
  res = makeRes();
  await parkingController.getParkingSessionBySlot(
    { params: { slotId: 's1' }, user: { id: 'u2', role: 'user' } },
    res
  );
  assert.equal(res.statusCode, 403);

  // User controller blocks invalid role & self-deletion
  res = makeRes();
  await userController.updateUser(
    { params: { id: 'u1' }, user: { id: 'admin1', role: 'admin' }, body: { role: 'superadmin' } },
    res
  );
  assert.equal(res.statusCode, 400);

  res = makeRes();
  await userController.deleteUser(
    { params: { id: 'admin1' }, user: { id: 'admin1', role: 'admin' } },
    res
  );
  assert.equal(res.statusCode, 400);

  // reservationHistoryRoutes POST / requires authorize('admin')
  const histRouter = require('../routes/reservationHistoryRoutes');
  const postLayer = histRouter.stack.find((l) => l.route?.path === '/' && l.route?.methods?.post);
  assert.ok(postLayer);
  assert.ok(postLayer.route.stack.some((s) => s.name === 'protect'));
  // authorize('admin') returns anonymous middleware after protect
  assert.ok(postLayer.route.stack.length >= 3);

  [clientPath, histCtrlPath, fbCtrlPath, parkCtrlPath, userCtrlPath].forEach(
    (p) => delete require.cache[p]
  );
});
