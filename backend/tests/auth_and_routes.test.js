const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('module');
const path = require('path');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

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

test('authController normalizes emails, handles password reset tokens, and updates profile', async () => {
  const users = [];
  let nextId = 1;

  const mockPrisma = {
    user: {
      findUnique: async ({ where }) =>
        users.find((u) => (where.id ? u.id === where.id : u.email === where.email)) || null,
      findFirst: async ({ where }) =>
        users.find((u) => {
          if (where.email && u.email !== where.email) return false;
          if (where.passwordResetToken && u.passwordResetToken !== where.passwordResetToken)
            return false;
          if (where.passwordResetExpires?.gt && !(u.passwordResetExpires > where.passwordResetExpires.gt))
            return false;
          return true;
        }) || null,
      create: async ({ data }) => {
        const created = { id: `u${nextId++}`, role: 'user', createdAt: new Date(), ...data };
        users.push(created);
        return created;
      },
      update: async ({ where, data }) => {
        const user = users.find((u) => u.id === where.id);
        Object.assign(user, data);
        return user;
      },
    },
    vehicle: { count: async () => 1 },
    reservationHistory: { findMany: async () => [] },
    booking: { count: async () => 0 },
  };

  const clientPath = path.resolve(__dirname, '../prisma/client.js');
  const authCtrlPath = path.resolve(__dirname, '../controllers/authController.js');
  delete require.cache[authCtrlPath];
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: mockPrisma };

  const authController = require(authCtrlPath);

  // Signup normalizes email
  let res = makeRes();
  await authController.signup(
    { body: { name: ' Alice ', email: ' Alice@Example.COM ', contact: '0171', password: 'password123' } },
    res
  );
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.email, 'alice@example.com');
  assert.ok(res.body.token);

  // Login works case-insensitively
  res = makeRes();
  await authController.login({ body: { email: 'ALICE@example.com', password: 'password123' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.name, 'Alice');

  // Forgot + Reset password flow
  res = makeRes();
  await authController.forgotPassword({ body: { email: 'alice@example.com' } }, res);
  assert.equal(res.statusCode, 200);
  const resetCode = res.body.resetToken;
  assert.ok(resetCode);

  res = makeRes();
  await authController.resetPassword(
    { body: { email: 'alice@example.com', token: resetCode, newPassword: 'newpassword123' } },
    res
  );
  assert.equal(res.statusCode, 200);

  // Old password rejected, new password accepted
  res = makeRes();
  await authController.login({ body: { email: 'alice@example.com', password: 'password123' } }, res);
  assert.equal(res.statusCode, 401);

  res = makeRes();
  await authController.login({ body: { email: 'alice@example.com', password: 'newpassword123' } }, res);
  assert.equal(res.statusCode, 200);

  // Update profile + password
  res = makeRes();
  await authController.updateMyProfile(
    {
      user: { id: 'u1' },
      body: { name: 'Alice Updated', contact: '01799', currentPassword: 'newpassword123', newPassword: 'finalpass123' },
    },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.name, 'Alice Updated');

  delete require.cache[clientPath];
  delete require.cache[authCtrlPath];
});

test('authMiddleware and protected routes enforce authentication and admin authorization', async () => {
  const { protect, authorize } = require('../middleware/authMiddleware');

  // Missing bearer token -> 401
  const res = makeRes();
  let nextCalled = false;
  await protect({ headers: {} }, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);

  // Non-admin on authorize('admin') -> 403
  const adminRes = makeRes();
  let adminNext = false;
  authorize('admin')({ user: { id: 'u1', role: 'user' } }, adminRes, () => {
    adminNext = true;
  });
  assert.equal(adminNext, false);
  assert.equal(adminRes.statusCode, 403);

  // Verify route stacks attach protect middleware
  const routeFiles = [
    '../routes/slotRoutes',
    '../routes/parkingRoutes',
    '../routes/vehicleRoutes',
    '../routes/reservationHistoryRoutes',
    '../routes/paymentInvoiceRoutes',
    '../routes/waitlistRoutes',
  ];
  for (const rel of routeFiles) {
    const router = require(rel);
    const hasRouterUseProtect = router.stack.some((layer) => layer.handle?.name === 'protect');
    const protectedRouteLayers = router.stack.filter((layer) =>
      layer.route?.stack?.some((s) => s.name === 'protect')
    );
    assert.ok(
      hasRouterUseProtect || protectedRouteLayers.length > 0,
      `Expected protect middleware in ${rel}`
    );
  }
});
