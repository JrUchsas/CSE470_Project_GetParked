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

const createInMemoryEnv = () => {
  const db = {
    slots: [
      {
        id: 'slot1',
        location: 'A-01',
        status: 'Available',
        type: 'car',
        reservedBy: null,
        vehicleId: null,
        bookingStart: null,
        bookingEnd: null,
      },
    ],
    vehicles: [
      { id: 'veh1', ownerId: 'u1', type: 'car', licensePlate: 'CAR-1', model: 'Corolla' },
      { id: 'veh2', ownerId: 'u2', type: 'Car', licensePlate: 'CAR-2', model: 'Civic' },
    ],
    bookings: [],
    waitlistAlerts: [
      { id: 'w1', userId: 'u2', vehicleType: 'car', slotId: null, status: 'ACTIVE', updatedAt: new Date() },
    ],
    shareRequests: [],
    parkingSessions: [],
    nextId: 1,
  };

  const mockPrisma = {
    slot: {
      findUnique: async ({ where, include }) => {
        const s = db.slots.find((item) => item.id === where.id);
        if (!s) return null;
        const copy = { ...s };
        if (include?.bookings) {
          copy.bookings = db.bookings.filter(
            (b) => b.slotId === s.id && ['ACTIVE', 'SCHEDULED'].includes(b.status)
          );
        }
        return copy;
      },
      findMany: async ({ where }) =>
        db.slots.filter((s) => {
          if (where?.status && s.status !== where.status) return false;
          if (where?.bookingEnd?.lt && !(s.bookingEnd && s.bookingEnd < where.bookingEnd.lt))
            return false;
          return true;
        }),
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
      update: async ({ where, data }) => {
        const s = db.slots.find((item) => item.id === where.id);
        Object.assign(s, data);
        return { ...s };
      },
    },
    vehicle: {
      findUnique: async ({ where }) => db.vehicles.find((v) => v.id === where.id) || null,
      findMany: async ({ where }) => db.vehicles.filter((v) => v.ownerId === where.ownerId),
    },
    booking: {
      create: async ({ data }) => {
        const created = { id: `b${db.nextId++}`, ...data };
        db.bookings.push(created);
        return created;
      },
      findFirst: async ({ where }) =>
        db.bookings
          .filter((b) => {
            if (where.slotId && b.slotId !== where.slotId) return false;
            if (where.status && b.status !== where.status) return false;
            if (where.bookingEnd?.gt && !(b.bookingEnd > where.bookingEnd.gt)) return false;
            return true;
          })
          .sort((a, b) => a.bookingStart - b.bookingStart)[0] || null,
      update: async ({ where, data }) => {
        const b = db.bookings.find((item) => item.id === where.id);
        Object.assign(b, data);
        return b;
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        db.bookings.forEach((b) => {
          if (where.slotId && b.slotId !== where.slotId) return;
          if (where.status && b.status !== where.status) return;
          Object.assign(b, data);
          count += 1;
        });
        return { count };
      },
    },
    waitlistAlert: {
      findMany: async ({ where }) =>
        db.waitlistAlerts.filter((a) => (where.status ? a.status === where.status : true)),
      updateMany: async ({ where, data }) => {
        let count = 0;
        db.waitlistAlerts.forEach((a) => {
          if (where.id?.in && !where.id.in.includes(a.id)) return;
          Object.assign(a, data);
          count += 1;
        });
        return { count };
      },
    },
    shareRequest: {
      findFirst: async () => null,
      findUnique: async ({ where, include }) => {
        const r = db.shareRequests.find((item) => item.id === where.id);
        if (!r) return null;
        return include?.slot ? { ...r, slot: db.slots.find((s) => s.id === r.slotId) } : r;
      },
      create: async ({ data }) => {
        const created = { id: `sr${db.nextId++}`, ...data };
        db.shareRequests.push(created);
        return created;
      },
      update: async ({ where, data }) => {
        const r = db.shareRequests.find((item) => item.id === where.id);
        Object.assign(r, data);
        return r;
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        db.shareRequests.forEach((r) => {
          if (where.slotId && r.slotId !== where.slotId) return;
          if (where.status && r.status !== where.status) return;
          if (where.id?.not && r.id === where.id.not) return;
          Object.assign(r, data);
          count += 1;
        });
        return { count };
      },
    },
    parkingSession: {
      findFirst: async ({ where }) =>
        db.parkingSessions.find((p) => p.slotId === where.slotId && !p.checkOutTime) || null,
    },
  };

  return { db, mockPrisma };
};

test('atomic slot reservation, scheduled booking promotion, waitlist alerts, and share transfer', async () => {
  const { db, mockPrisma } = createInMemoryEnv();
  const clientPath = path.resolve(__dirname, '../prisma/client.js');
  const lifecyclePath = path.resolve(__dirname, '../utils/slotLifecycle.js');
  const slotCtrlPath = path.resolve(__dirname, '../controllers/slotController.js');
  const shareCtrlPath = path.resolve(__dirname, '../controllers/shareController.js');
  const schedulerPath = path.resolve(__dirname, '../services/scheduler.js');

  [lifecyclePath, slotCtrlPath, shareCtrlPath, schedulerPath].forEach((p) => delete require.cache[p]);
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: mockPrisma };

  const slotController = require(slotCtrlPath);
  const shareController = require(shareCtrlPath);
  const scheduler = require(schedulerPath);

  const now = Date.now();
  const start1 = new Date(now + 10 * 60 * 1000).toISOString();
  const end1 = new Date(now + 70 * 60 * 1000).toISOString();

  // 1. User 1 reserves Available slot1
  let res = makeRes();
  await slotController.updateSlot(
    {
      params: { id: 'slot1' },
      user: { id: 'u1', role: 'user' },
      body: {
        status: 'Reserved',
        reservedBy: 'u1',
        vehicleId: 'veh1',
        bookingStart: start1,
        bookingEnd: end1,
      },
    },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(db.slots[0].reservedBy, 'u1');

  // 2. Concurrent reserve attempt on same Reserved slot returns 409 Conflict
  res = makeRes();
  await slotController.updateSlot(
    {
      params: { id: 'slot1' },
      user: { id: 'u2', role: 'user' },
      body: {
        status: 'Reserved',
        reservedBy: 'u2',
        vehicleId: 'veh2',
        bookingStart: new Date(now + 180 * 60 * 1000).toISOString(),
        bookingEnd: new Date(now + 240 * 60 * 1000).toISOString(),
      },
    },
    res
  );
  assert.equal(res.statusCode, 409);

  // 3. Scheduled booking overlapping start1..end1 is rejected with 409
  res = makeRes();
  await slotController.createScheduledBooking(
    {
      params: { id: 'slot1' },
      user: { id: 'u2', role: 'user' },
      body: {
        vehicleId: 'veh2',
        bookingStart: new Date(now + 30 * 60 * 1000).toISOString(),
        bookingEnd: new Date(now + 90 * 60 * 1000).toISOString(),
      },
    },
    res
  );
  assert.equal(res.statusCode, 409);

  // 4. Non-overlapping future booking succeeds as SCHEDULED
  const futureStart = new Date(now + 180 * 60 * 1000).toISOString();
  const futureEnd = new Date(now + 240 * 60 * 1000).toISOString();
  res = makeRes();
  await slotController.createScheduledBooking(
    {
      params: { id: 'slot1' },
      user: { id: 'u2', role: 'user' },
      body: {
        vehicleId: 'veh2',
        bookingStart: futureStart,
        bookingEnd: futureEnd,
      },
    },
    res
  );
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.status, 'SCHEDULED');

  // 5. Share request & accept transfers active reservation to u2
  res = makeRes();
  await shareController.createShareRequest(
    {
      user: { id: 'u2' },
      body: {
        slotId: 'slot1',
        originalUserId: 'u1',
        requestedStartTime: start1,
        requestedEndTime: end1,
      },
    },
    res
  );
  assert.equal(res.statusCode, 201);
  const reqId = res.body.shareRequest.id;

  res = makeRes();
  await shareController.acceptShareRequestAndCancelMyReservation(
    { params: { id: reqId }, user: { id: 'u1' } },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(db.slots[0].reservedBy, 'u2');

  // 6. Cancelling u2's active reservation promotes the SCHEDULED booking first
  res = makeRes();
  await slotController.updateSlot(
    {
      params: { id: 'slot1' },
      user: { id: 'u2', role: 'user' },
      body: { status: 'Available', reservedBy: null },
    },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(db.slots[0].status, 'Reserved');
  assert.equal(db.slots[0].reservedBy, 'u2');
  assert.equal(db.waitlistAlerts[0].status, 'ACTIVE');

  // 7. Cancelling promoted reservation frees the bay and triggers WaitlistAlert -> NOTIFIED
  res = makeRes();
  await slotController.updateSlot(
    {
      params: { id: 'slot1' },
      user: { id: 'u2', role: 'user' },
      body: { status: 'Available', reservedBy: null },
    },
    res
  );
  assert.equal(res.statusCode, 200);
  assert.equal(db.slots[0].status, 'Available');
  assert.equal(db.waitlistAlerts[0].status, 'NOTIFIED');
  assert.equal(db.waitlistAlerts[0].notifiedSlotLocation, 'A-01');

  // 8. Expired reservation without active ParkingSession is auto-released by scheduler
  db.slots[0].status = 'Reserved';
  db.slots[0].reservedBy = 'u1';
  db.slots[0].bookingStart = new Date(now - 120 * 60 * 1000);
  db.slots[0].bookingEnd = new Date(now - 30 * 60 * 1000);
  const released = await scheduler.releaseExpiredReservations();
  assert.equal(released, 1);
  assert.equal(db.slots[0].status, 'Available');

  [clientPath, lifecyclePath, slotCtrlPath, shareCtrlPath, schedulerPath].forEach(
    (p) => delete require.cache[p]
  );
});

test('waitlistController immediately notifies when matching bay is already available', async () => {
  const { db, mockPrisma } = createInMemoryEnv();
  const clientPath = path.resolve(__dirname, '../prisma/client.js');
  const waitlistCtrlPath = path.resolve(__dirname, '../controllers/waitlistController.js');

  mockPrisma.waitlistAlert.create = async ({ data }) => {
    const created = { id: `w${db.nextId++}`, updatedAt: new Date(), ...data };
    db.waitlistAlerts.push(created);
    return created;
  };
  mockPrisma.waitlistAlert.update = async ({ where, data }) => {
    const alert = db.waitlistAlerts.find((a) => a.id === where.id);
    Object.assign(alert, data);
    return alert;
  };
  mockPrisma.waitlistAlert.findMany = async ({ where }) =>
    db.waitlistAlerts.filter((a) => {
      if (where.userId && a.userId !== where.userId) return false;
      if (where.status?.in && !where.status.in.includes(a.status)) return false;
      if (typeof where.status === 'string' && a.status !== where.status) return false;
      return true;
    });

  delete require.cache[waitlistCtrlPath];
  require.cache[clientPath] = { id: clientPath, filename: clientPath, loaded: true, exports: mockPrisma };

  const waitlistController = require(waitlistCtrlPath);

  // slot1 is Available ('car'), u1 creates alert -> immediately NOTIFIED
  let res = makeRes();
  await waitlistController.createWaitlistAlert(
    { user: { id: 'u1' }, body: { vehicleType: 'car' } },
    res
  );
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.status, 'NOTIFIED');
  assert.equal(res.body.notifiedSlotLocation, 'A-01');

  // u2 has an ACTIVE alert -> getMyWaitlistAlerts promotes it to NOTIFIED when A-01 is Available
  res = makeRes();
  await waitlistController.getMyWaitlistAlerts({ user: { id: 'u2' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body[0].status, 'NOTIFIED');
  assert.equal(res.body[0].notifiedSlotLocation, 'A-01');

  delete require.cache[clientPath];
  delete require.cache[waitlistCtrlPath];
});
