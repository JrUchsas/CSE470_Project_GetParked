const { PrismaClient } = require('../node_modules/.prisma/client-v2');

const globalForPrisma = globalThis;

const prisma = globalForPrisma.__getParkedPrisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__getParkedPrisma = prisma;
}

module.exports = prisma;
