import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LuPlus,
  LuSquareParking,
  LuUsers,
  LuCar,
  LuStar,
  LuReceipt,
  LuClipboardList,
  LuSettings,
  LuTriangleAlert,
  LuArrowRight,
  LuRefreshCw,
  LuDownload,
} from 'react-icons/lu';
import CreateSlotModal from '../components/CreateSlotModal';
import AdminAnalytics from '../components/AdminAnalytics';
import { downloadCsv } from '../utils/csvExport';
import {
  createSlot,
  getAdminDashboardAnalytics,
  getSlots,
  getAllUsers,
  getAllVehicles,
  getAllReservationHistory,
  getAllPaymentInvoices,
  getPaymentStatistics,
  getAllFeedback,
} from '../services/api';
import '../styles/custom-admin.css';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState({
    slots: [],
    users: [],
    vehicles: [],
    reservations: [],
    invoices: [],
    paymentStats: {},
    feedback: [],
  });

  const loadAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    setError('');
    try {
      const data = await getAdminDashboardAnalytics();
      setDashboardData({
        slots: Array.isArray(data?.slots) ? data.slots : [],
        users: Array.isArray(data?.users) ? data.users : [],
        vehicles: Array.isArray(data?.vehicles) ? data.vehicles : [],
        reservations: Array.isArray(data?.reservations) ? data.reservations : [],
        invoices: Array.isArray(data?.invoices) ? data.invoices : [],
        paymentStats: data?.paymentStats || {},
        feedback: Array.isArray(data?.feedback) ? data.feedback : [],
      });
    } catch (primaryErr) {
      const results = await Promise.allSettled([
        getSlots(),
        getAllUsers(),
        getAllVehicles(),
        getAllReservationHistory(),
        getAllPaymentInvoices(),
        getPaymentStatistics(),
        getAllFeedback(),
      ]);

      const [
        slotsRes,
        usersRes,
        vehiclesRes,
        reservationsRes,
        invoicesRes,
        paymentStatsRes,
        feedbackRes,
      ] = results;

      const allFailed = results.every((r) => r.status === 'rejected');
      if (allFailed) {
        setError(
          primaryErr.response?.data?.message ||
            primaryErr.message ||
            'Failed to load admin analytics from the API.'
        );
      }

      setDashboardData({
        slots: slotsRes.status === 'fulfilled' && Array.isArray(slotsRes.value) ? slotsRes.value : [],
        users: usersRes.status === 'fulfilled' && Array.isArray(usersRes.value) ? usersRes.value : [],
        vehicles: vehiclesRes.status === 'fulfilled' && Array.isArray(vehiclesRes.value) ? vehiclesRes.value : [],
        reservations:
          reservationsRes.status === 'fulfilled' && Array.isArray(reservationsRes.value)
            ? reservationsRes.value
            : [],
        invoices:
          invoicesRes.status === 'fulfilled' && Array.isArray(invoicesRes.value)
            ? invoicesRes.value
            : [],
        paymentStats:
          paymentStatsRes.status === 'fulfilled' && paymentStatsRes.value
            ? paymentStatsRes.value
            : {},
        feedback:
          feedbackRes.status === 'fulfilled' && Array.isArray(feedbackRes.value)
            ? feedbackRes.value
            : [],
      });
    } finally {
      setAnalyticsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleCreateSlot = async (slotData) => {
    setError('');
    try {
      await createSlot(slotData);
      setIsCreateModalOpen(false);
      loadAnalytics();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create bay.');
      throw err;
    }
  };

  return (
    <div className="admin-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuSettings size={24} strokeWidth={1.5} />
            </span>
            Admin console
          </h1>
          <p className="homepage-subtitle">
            Live revenue analytics, bay occupancy, driver feedback, and management tools
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="admin-btn update"
            disabled={analyticsLoading}
            onClick={() => {
              const totalRev =
                dashboardData.paymentStats?.totalRevenue ??
                dashboardData.invoices.reduce((sum, i) => sum + (i.totalAmount || 0), 0);
              const availableBays = dashboardData.slots.filter((s) => s.status === 'Available').length;
              const reservedBays = dashboardData.slots.filter((s) => s.status === 'Reserved').length;
              const occupiedBays = dashboardData.slots.filter((s) => s.status === 'Occupied').length;
              const avgRating =
                dashboardData.feedback.length > 0
                  ? (
                      dashboardData.feedback.reduce((sum, f) => sum + (f.rating || 0), 0) /
                      dashboardData.feedback.length
                    ).toFixed(2)
                  : 'N/A';

              downloadCsv(
                `getparked-analytics-summary-${new Date().toISOString().slice(0, 10)}.csv`,
                ['Metric', 'Value'],
                [
                  ['Total Bays', dashboardData.slots.length],
                  ['Available Bays', availableBays],
                  ['Reserved Bays', reservedBays],
                  ['Occupied Bays', occupiedBays],
                  ['Registered Users', dashboardData.users.length],
                  ['Registered Vehicles', dashboardData.vehicles.length],
                  ['Total Reservations', dashboardData.reservations.length],
                  ['Total Invoices', dashboardData.invoices.length],
                  ['Total Revenue (Taka)', totalRev],
                  ['Today Revenue (Taka)', dashboardData.paymentStats?.todayRevenue ?? 0],
                  ['Average Rating', avgRating],
                  ['Total Feedback Entries', dashboardData.feedback.length],
                ]
              );
            }}
          >
            <LuDownload size={14} strokeWidth={1.75} />
            <span>Export summary CSV</span>
          </button>
          <button
            type="button"
            className="admin-btn update"
            onClick={loadAnalytics}
            disabled={analyticsLoading}
          >
            <LuRefreshCw size={14} strokeWidth={1.75} />
            <span>{analyticsLoading ? 'Refreshing...' : 'Refresh metrics'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="error-container" style={{ marginBottom: 20 }}>
          <div className="error-icon">
            <LuTriangleAlert size={24} strokeWidth={1.5} />
          </div>
          <h3 className="error-title">Error</h3>
          <p className="error-message">{error}</p>
        </div>
      )}

      <AdminAnalytics
        slots={dashboardData.slots}
        users={dashboardData.users}
        vehicles={dashboardData.vehicles}
        reservations={dashboardData.reservations}
        invoices={dashboardData.invoices}
        paymentStats={dashboardData.paymentStats}
        feedback={dashboardData.feedback}
        loading={analyticsLoading}
        onNavigate={navigate}
      />

      <div className="admin-section-heading">
        <h2>Management tools</h2>
        <p>Inspect and update individual resources</p>
      </div>

      <div className="admin-dashboard-grid">
        <div className="admin-dashboard-tile" onClick={() => setIsCreateModalOpen(true)}>
          <div className="tile-header">
            <span className="tile-icon">
              <LuPlus size={18} strokeWidth={1.75} />
            </span>
            <LuArrowRight size={16} strokeWidth={1.5} className="tile-arrow" />
          </div>
          <h3 className="tile-title">Create bay</h3>
          <p className="tile-description">Add a new parking bay location and vehicle type.</p>
        </div>

        <div className="admin-dashboard-tile" onClick={() => navigate('/admin/manage-slots')}>
          <div className="tile-header">
            <span className="tile-icon emerald">
              <LuSquareParking size={18} strokeWidth={1.75} />
            </span>
            <LuArrowRight size={16} strokeWidth={1.5} className="tile-arrow" />
          </div>
          <h3 className="tile-title">Manage bays</h3>
          <p className="tile-description">Inspect occupancy, edit bay details, or remove bays.</p>
        </div>

        <div className="admin-dashboard-tile" onClick={() => navigate('/admin/manage-users')}>
          <div className="tile-header">
            <span className="tile-icon indigo">
              <LuUsers size={18} strokeWidth={1.75} />
            </span>
            <LuArrowRight size={16} strokeWidth={1.5} className="tile-arrow" />
          </div>
          <h3 className="tile-title">Manage users</h3>
          <p className="tile-description">Update driver details, roles, and account access.</p>
        </div>

        <div className="admin-dashboard-tile" onClick={() => navigate('/admin/vehicles')}>
          <div className="tile-header">
            <span className="tile-icon sky">
              <LuCar size={18} strokeWidth={1.75} />
            </span>
            <LuArrowRight size={16} strokeWidth={1.5} className="tile-arrow" />
          </div>
          <h3 className="tile-title">Registered vehicles</h3>
          <p className="tile-description">Review and edit all vehicles across driver accounts.</p>
        </div>

        <div className="admin-dashboard-tile" onClick={() => navigate('/admin/reservations')}>
          <div className="tile-header">
            <span className="tile-icon teal">
              <LuClipboardList size={18} strokeWidth={1.75} />
            </span>
            <LuArrowRight size={16} strokeWidth={1.5} className="tile-arrow" />
          </div>
          <h3 className="tile-title">Reservations</h3>
          <p className="tile-description">Inspect reservation history, violations, and payment status.</p>
        </div>

        <div className="admin-dashboard-tile" onClick={() => navigate('/admin/payment-history')}>
          <div className="tile-header">
            <span className="tile-icon rose">
              <LuReceipt size={18} strokeWidth={1.75} />
            </span>
            <LuArrowRight size={16} strokeWidth={1.5} className="tile-arrow" />
          </div>
          <h3 className="tile-title">Payment history</h3>
          <p className="tile-description">Track revenue totals and inspect issued invoices.</p>
        </div>

        <div className="admin-dashboard-tile" onClick={() => navigate('/admin/feedback')}>
          <div className="tile-header">
            <span className="tile-icon amber">
              <LuStar size={18} strokeWidth={1.75} />
            </span>
            <LuArrowRight size={16} strokeWidth={1.5} className="tile-arrow" />
          </div>
          <h3 className="tile-title">Driver feedback</h3>
          <p className="tile-description">Review ratings and comments left after parking sessions.</p>
        </div>
      </div>

      {isCreateModalOpen && (
        <CreateSlotModal
          onClose={() => setIsCreateModalOpen(false)}
          onCreateSlot={handleCreateSlot}
        />
      )}
    </div>
  );
};

export default AdminDashboard;
