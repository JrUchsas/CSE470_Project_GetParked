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

test('slot address, maintenance mode, favorites, recurring bookings, and configurable pricing', async () => {
  const db = {
    slots: [],
    vehicles: [{ id: 'veh1', ownerId: 'u1', type: 'car', licensePlate: 'CAR-1' }],
    bookings: [],
    favorites: [],
    shareRequests: [],
    waitlistAlerts: [],
    pricingConfig: null,
    nextId: 1,
  };

  const mockPrisma = {
    pricingConfig: {
      findUnique: async () => db.pricingConfig,
      upsert: async ({ update, create }) => {
        db.pricingConfig = db.pricingConfig
          ? { ...db.pricingConfig, ...update }
          : { id: 'pc1', ...create };
        return db.pricingConfig;
      },
    },
    slot: {
      findUnique: async ({ where, include }) => {
        const s = db.slots.find((x) =>
          where.id ? x.id === where.id : x.location === where.location
        );
        if (!s) return null;
        const copy = { ...s };
        if (include?.bookings) {
          copy.bookings = db.bookings.filter(
            (b) => b.slotId === s.id && ['ACTIVE', 'SCHEDULED'].includes(b.status)
          );
        }
        return copy;
      },
      create: async ({ data }) => {
        const created = { id: `slot${db.nextId++}`, ...data };
        db.slots.push(created);
        return created;
      },
      update: async ({ where, data }) => {
        const s = db.slots.find((x) => x.id === where.id);
        Object.assign(s, data);
        return { ...s };
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        db.slots.forEach((s) => {
          if (where.id && s.id !== where.id) return;
          if (where.status && s.status !== where.status) return;
          Object.assign(s, data);
          count += 1;
        });
        return { count };
      },
    },
    vehicle: {
      findUnique: async ({ where }) => db.vehicles.find((v) => v.id === where.id) || null,
    },
    booking: {
      create: async ({ data }) => {
        const created = { id: `b${db.nextId++}`, ...data };
        db.bookings.push(created);
        return created;
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        db.bookings.forEach((b) => {
          if (where.slotId && b.slotId !== where.slotId) return;
          if (where.status?.in && !where.status.in.includes(b.status)) return;
          Object.assign(b, data);
          count += 1;
        });
        return { count };
      },
    },
    favoriteSlot: {
      findFirst: async ({ where }) =>
        db.favorites.find((f) => f.userId === where.userId && f.slotId === where.slotId) || null,
      findMany: async ({ where }) => db.favorites.filter((f) => f.userId === where.userId),
      create: async ({ data }) => {
        const created = { id: `fav${db.nextId++}`, ...data };
        db.favorites.push(created);
        return created;
      },
      delete: async ({ where }) => {
        const idx = db.favorites.findIndex((f) => f.id === where.id);
        if (idx >= 0) db.favorites.splice(idx, 1);
      },
    },
    shareRequest: { updateMany: async () => ({ count: 0 }) },
    waitlistAlert: { findMany: async () => [], updateMany: async () => ({ count: 0 }) },
  };

  const clientPath = path.resolve(__dirname, '../prisma/client.js');
  const pricingPath = path.resolve(__dirname, '../utils/pricing.js');
  const lifecyclePath = path.resolve(__dirname, '../utils/slotLifecycle.js');
  const slotCtrlPath = path.resolve(__dirname, '../controllers/slotController.js');

  [pricingPath, lifecyclePath, slotCtrlPath].forEach((p) => delete require.cache[p]);
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: mockPrisma };

  const pricing = require(pricingPath);
  const slotController = require(slotCtrlPath);

  // 1. Create bay with address
  let res = makeRes();
  await slotController.createSlot(
    {
      body: {
        location: 'D-01',
        vehicleType: 'car',
        address: 'Basement B2, East Wing — Banani',
      },
    },
    res
  );
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.location, 'D-01');
  assert.equal(res.body.address, 'Basement B2, East Wing — Banani');
  const slotId = res.body.id;

  // 1b. Admin edits an Available bay's location and address (with status: 'Available' in body)
  res = makeRes();
  await slotController.updateSlot(
    {
      params: { id: slotId },
      user: { id: 'admin1', role: 'admin' },
      body: {
        location: 'D-02',
        address: 'Level 3, Rooftop — Gulshan-1',
        type: 'car',
        status: 'Available',
        bookingStart: null,
        bookingEnd: null,
      },
    },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.location, 'D-02');
  assert.equal(res.body.address, 'Level 3, Rooftop — Gulshan-1');

  // 2. Toggle favorite on and off
  res = makeRes();
  await slotController.toggleFavoriteSlot(
    { params: { id: slotId }, user: { id: 'u1' } },
    res
  );
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.favorited, true);

  res = makeRes();
  await slotController.getMyFavoriteSlotIds({ user: { id: 'u1' } }, res);
  assert.deepEqual(res.body, [slotId]);

  // 3. Create recurring commuter bookings for future dates
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const startDate = tomorrow.toISOString().slice(0, 10);
  res = makeRes();
  await slotController.createRecurringBookings(
    {
      params: { id: slotId },
      user: { id: 'u1', role: 'user' },
      body: {
        vehicleId: 'veh1',
        startDate,
        startTime: '09:00',
        endTime: '17:00',
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        weeks: 1,
      },
    },
    res
  );
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.createdCount, 7);
  assert.ok(res.body.recurrenceGroupId.startsWith('REC-'));

  // 4. Putting bay into Maintenance cancels scheduled bookings and blocks new bookings
  res = makeRes();
  await slotController.updateSlot(
    {
      params: { id: slotId },
      user: { id: 'admin1', role: 'admin' },
      body: { status: 'Maintenance' },
    },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.status, 'Maintenance');
  assert.ok(db.bookings.every((b) => b.status === 'CANCELLED'));

  res = makeRes();
  await slotController.updateSlot(
    {
      params: { id: slotId },
      user: { id: 'u1', role: 'user' },
      body: {
        status: 'Reserved',
        reservedBy: 'u1',
        vehicleId: 'veh1',
        bookingStart: new Date(Date.now() + 3600000).toISOString(),
        bookingEnd: new Date(Date.now() + 7200000).toISOString(),
      },
    },
    res
  );
  assert.equal(res.statusCode, 400);

  // 5. Configurable pricing overrides defaults accurately
  const updatedCfg = await pricing.updatePricingConfig({
    carRate: 180,
    onlineReservationFee: 30,
    overstayPenaltyPerMin: 2,
  });
  const activeCfg = await pricing.getActivePricingConfig();
  assert.equal(updatedCfg.carRate, 180);
  assert.equal(activeCfg.onlineReservationFee, 30);

  const charges = pricing.calculateParkingCharges(
    'car',
    new Date('2026-12-06T10:00:00Z'),
    new Date('2026-12-06T11:10:00Z'), // 70 mins -> 210 parking + 30 online + 20 penalty = 260
    new Date('2026-12-06T11:00:00Z'),
    activeCfg
  );
  assert.equal(charges.parkingFee, 210);
  assert.equal(charges.onlineReservationFee, 30);
  assert.equal(charges.penaltyFee, 20);
  assert.equal(charges.finalCalculatedFee, 260);

  [clientPath, pricingPath, lifecyclePath, slotCtrlPath].forEach(
    (p) => delete require.cache[p]
  );
});
