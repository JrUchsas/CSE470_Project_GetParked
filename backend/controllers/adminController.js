const prisma = require('../prisma/client');
const { getActivePricingConfig, updatePricingConfig } = require('../utils/pricing');

// @desc    Get aggregated dashboard statistics and analytics datasets
// @route   GET /api/admin/analytics
// @access  Private/Admin
const getAdminDashboardAnalytics = async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const [
      slots,
      users,
      vehicles,
      reservations,
      invoices,
      feedback,
      totalInvoices,
      totalRevenueAgg,
      todayInvoices,
      todayRevenueAgg,
    ] = await Promise.all([
      prisma.slot.findMany({
        select: {
          id: true,
          location: true,
          status: true,
          type: true,
          reservedBy: true,
        },
      }),
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
      }),
      prisma.vehicle.findMany({
        select: {
          id: true,
          type: true,
          ownerId: true,
        },
      }),
      prisma.reservationHistory.findMany({
        select: {
          id: true,
          slotLocation: true,
          vehicleType: true,
          fee: true,
          paymentStatus: true,
          violationType: true,
          penaltyFee: true,
          checkOutTime: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.paymentInvoice.findMany({
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          paymentDate: true,
          paymentStatus: true,
        },
        orderBy: { paymentDate: 'desc' },
      }),
      prisma.feedback.findMany({
        include: {
          user: { select: { name: true, email: true } },
          reservationHistory: { select: { slotLocation: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.paymentInvoice.count(),
      prisma.paymentInvoice.aggregate({
        _sum: { totalAmount: true },
      }),
      prisma.paymentInvoice.count({
        where: {
          paymentDate: {
            gte: todayStart,
            lte: todayEnd,
          },
        },
      }),
      prisma.paymentInvoice.aggregate({
        where: {
          paymentDate: {
            gte: todayStart,
            lte: todayEnd,
          },
        },
        _sum: { totalAmount: true },
      }),
    ]);

    res.json({
      slots,
      users,
      vehicles,
      reservations,
      invoices,
      feedback,
      paymentStats: {
        totalInvoices,
        totalRevenue: totalRevenueAgg._sum.totalAmount || 0,
        todayInvoices,
        todayRevenue: todayRevenueAgg._sum.totalAmount || 0,
      },
    });
  } catch (error) {
    console.error('Error fetching admin dashboard analytics:', error);
    res.status(500).json({ message: 'Failed to load admin analytics', error: error.message });
  }
};

// @desc    Get active pricing configuration
// @route   GET /api/admin/pricing (and GET /api/pricing)
// @access  Public
const getPricing = async (req, res) => {
  try {
    const config = await getActivePricingConfig();
    res.json(config);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load pricing configuration' });
  }
};

// @desc    Update active pricing configuration
// @route   PUT /api/admin/pricing
// @access  Private/Admin
const updatePricing = async (req, res) => {
  try {
    const updated = await updatePricingConfig(req.body || {});
    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to update pricing configuration' });
  }
};

module.exports = {
  getAdminDashboardAnalytics,
  getPricing,
  updatePricing,
};
