import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  LuCircleDollarSign,
  LuSquareParking,
  LuStar,
  LuUsers,
  LuTrendingUp,
  LuMessageSquare,
  LuTriangleAlert,
  LuArrowRight,
  LuCar,
} from 'react-icons/lu';
import { formatVehicleType, BayPlate } from './VehicleIcons';

const STATUS_COLORS = {
  Available: '#10b981',
  Reserved: '#f59e0b',
  Occupied: '#f43f5e',
};

const ChartTooltip = ({ active, payload, label, suffix = '' }) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="admin-chart-tooltip">
      {label && <div className="admin-chart-tooltip-label">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="admin-chart-tooltip-row">
          <span
            className="admin-chart-tooltip-dot"
            style={{ backgroundColor: entry.color || '#2563eb' }}
          />
          <span>{entry.name}:</span>
          <strong className="tabular-nums">
            {entry.value}
            {suffix}
          </strong>
        </div>
      ))}
    </div>
  );
};

const AdminAnalytics = ({
  slots,
  users,
  vehicles,
  reservations,
  invoices,
  paymentStats,
  feedback,
  loading,
  onNavigate,
  section = 'all',
}) => {
  const analytics = useMemo(() => {
    const availableCount = slots.filter((s) => s.status === 'Available').length;
    const reservedCount = slots.filter((s) => s.status === 'Reserved').length;
    const occupiedCount = slots.filter((s) => s.status === 'Occupied').length;
    const totalSlots = slots.length;
    const activeUsageRate =
      totalSlots > 0 ? Math.round(((occupiedCount + reservedCount) / totalSlots) * 100) : 0;

    const totalRevenue =
      paymentStats?.totalRevenue ??
      invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
    const todayRevenue = paymentStats?.todayRevenue ?? 0;
    const todayInvoices = paymentStats?.todayInvoices ?? 0;

    const totalRatings = feedback.reduce((sum, item) => sum + (item.rating || 0), 0);
    const avgRating = feedback.length > 0 ? (totalRatings / feedback.length).toFixed(1) : null;

    const paidReservations = reservations.filter((r) => r.paymentStatus === 'Paid').length;
    const unpaidReservations = reservations.length - paidReservations;
    const violationItems = reservations.filter((r) => Boolean(r.violationType));
    const totalPenalty = violationItems.reduce((sum, r) => sum + (r.penaltyFee || 0), 0);
    const paidPct =
      reservations.length > 0
        ? Math.round((paidReservations / reservations.length) * 100)
        : 0;

    // 1. Daily Revenue Trend (last 7 days)
    const dailyMap = {};
    const orderedDays = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - offset);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      dailyMap[key] = { day: label, revenue: 0, invoices: 0 };
      orderedDays.push(key);
    }

    invoices.forEach((inv) => {
      if (!inv.paymentDate) return;
      const dateObj = new Date(inv.paymentDate);
      if (Number.isNaN(dateObj.getTime())) return;
      dateObj.setHours(0, 0, 0, 0);
      const key = dateObj.toISOString().slice(0, 10);
      if (dailyMap[key]) {
        dailyMap[key].revenue += inv.totalAmount || 0;
        dailyMap[key].invoices += 1;
      }
    });

    const revenueTrendData = orderedDays.map((k) => dailyMap[k]);

    // 2. Slot Status Donut
    const slotStatusData = [
      { name: 'Available', value: availableCount },
      { name: 'Reserved', value: reservedCount },
      { name: 'Occupied', value: occupiedCount },
    ].filter((d) => d.value > 0);

    // 3. Feedback Ratings Distribution (5★ down to 1★)
    const ratingCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    feedback.forEach((item) => {
      const r = Math.min(5, Math.max(1, Math.round(item.rating || 0)));
      if (r >= 1 && r <= 5) {
        ratingCounts[r] += 1;
      }
    });
    const feedbackDistributionData = [5, 4, 3, 2, 1].map((stars) => ({
      rating: `${stars} Star${stars > 1 ? 's' : ''}`,
      reviews: ratingCounts[stars],
    }));

    // 4. Activity & Vehicles by Type
    const typeCounts = {};
    const normalizeKey = (raw) => (raw || 'other').trim().toLowerCase();

    reservations.forEach((res) => {
      const k = normalizeKey(res.vehicleType);
      if (!typeCounts[k]) {
        typeCounts[k] = {
          type: formatVehicleType(k),
          sessions: 0,
          vehicles: 0,
        };
      }
      typeCounts[k].sessions += 1;
    });

    vehicles.forEach((v) => {
      const k = normalizeKey(v.type);
      if (!typeCounts[k]) {
        typeCounts[k] = {
          type: formatVehicleType(k),
          sessions: 0,
          vehicles: 0,
        };
      }
      typeCounts[k].vehicles += 1;
    });

    const vehicleTypeData = Object.values(typeCounts).sort(
      (a, b) => b.sessions + b.vehicles - (a.sessions + a.vehicles)
    );

    // 5. Top Utilized Bays
    const bayStats = {};
    reservations.forEach((res) => {
      const loc = res.slotLocation || 'Unknown';
      if (!bayStats[loc]) {
        bayStats[loc] = { location: loc, sessions: 0, revenue: 0 };
      }
      bayStats[loc].sessions += 1;
      if (res.paymentStatus === 'Paid') {
        bayStats[loc].revenue += res.fee || 0;
      }
    });

    const topBays = Object.values(bayStats)
      .sort((a, b) => b.sessions - a.sessions)
      .slice(0, 4);
    const maxBaySessions = topBays.length > 0 ? topBays[0].sessions : 1;

    // 6. Recent Feedback
    const recentFeedback = [...feedback]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 4);

    return {
      availableCount,
      reservedCount,
      occupiedCount,
      totalSlots,
      activeUsageRate,
      totalRevenue,
      todayRevenue,
      todayInvoices,
      avgRating,
      paidReservations,
      unpaidReservations,
      paidPct,
      violationCount: violationItems.length,
      totalPenalty,
      revenueTrendData,
      slotStatusData,
      feedbackDistributionData,
      vehicleTypeData,
      topBays,
      maxBaySessions,
      recentFeedback,
    };
  }, [slots, vehicles, reservations, invoices, paymentStats, feedback]);

  if (loading) {
    if (section === 'charts') return null;
    return (
      <div className="admin-analytics-loading">
        <div className="loading-spinner-modern" />
        <span className="loading-text">Loading analytics &amp; statistics</span>
      </div>
    );
  }

  const showKpis = section === 'all' || section === 'kpis';
  const showCharts = section === 'all' || section === 'charts';

  return (
    <div className="admin-analytics-wrapper">
      {showKpis && (
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card" onClick={() => onNavigate('/admin/payment-history')}>
          <div className="admin-kpi-body">
            <span className="admin-kpi-label">Total revenue</span>
            <div className="admin-kpi-value tabular-nums">{analytics.totalRevenue} Taka</div>
            <span className="admin-kpi-sub tabular-nums">
              Today: {analytics.todayRevenue} Taka ({analytics.todayInvoices} paid)
            </span>
          </div>
          <span className="admin-kpi-badge emerald">
            <LuCircleDollarSign size={18} strokeWidth={1.75} />
          </span>
        </div>

        <div className="admin-kpi-card" onClick={() => onNavigate('/admin/manage-slots')}>
          <div className="admin-kpi-body">
            <span className="admin-kpi-label">Bay occupancy</span>
            <div className="admin-kpi-value tabular-nums">
              {analytics.occupiedCount} / {analytics.totalSlots} occupied
            </div>
            <span className="admin-kpi-sub tabular-nums">
              {analytics.availableCount} available &bull; {analytics.reservedCount} reserved
            </span>
          </div>
          <span className="admin-kpi-badge blue">
            <LuSquareParking size={18} strokeWidth={1.75} />
          </span>
        </div>

        <div className="admin-kpi-card" onClick={() => onNavigate('/admin/feedback')}>
          <div className="admin-kpi-body">
            <span className="admin-kpi-label">Driver rating</span>
            <div className="admin-kpi-value tabular-nums">
              {analytics.avgRating ? `${analytics.avgRating} / 5.0` : 'No ratings'}
            </div>
            <span className="admin-kpi-sub tabular-nums">
              {feedback.length} {feedback.length === 1 ? 'review' : 'reviews'} submitted
            </span>
          </div>
          <span className="admin-kpi-badge amber">
            <LuStar size={18} strokeWidth={1.75} />
          </span>
        </div>

        <div className="admin-kpi-card" onClick={() => onNavigate('/admin/manage-users')}>
          <div className="admin-kpi-body">
            <span className="admin-kpi-label">Platform activity</span>
            <div className="admin-kpi-value tabular-nums">
              {users.length} users &bull; {vehicles.length} vehicles
            </div>
            <span className="admin-kpi-sub tabular-nums">
              {reservations.length} sessions &bull; {analytics.violationCount} violations
            </span>
          </div>
          <span className="admin-kpi-badge indigo">
            <LuUsers size={18} strokeWidth={1.75} />
          </span>
        </div>
      </div>
      )}

      {showCharts && (
      <>
      {/* 4 Recharts Visualizations */}
      <div className="admin-charts-grid">
        <div className="admin-analytics-card">
          <div className="admin-chart-header">
            <div>
              <h3 className="admin-chart-title">
                <LuTrendingUp size={16} strokeWidth={1.75} className="ui-icon" />
                <span>Revenue trend (last 7 days)</span>
              </h3>
              <p className="admin-chart-subtitle">Daily collected invoice totals</p>
            </div>
            <span className="status-badge paid tabular-nums">{invoices.length} invoices</span>
          </div>
          <div className="admin-chart-canvas">
            <ResponsiveContainer width="100%" height={235}>
              <AreaChart
                data={analytics.revenueTrendData}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="revenueAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip suffix=" Taka" />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#2563eb"
                  strokeWidth={2.25}
                  fill="url(#revenueAreaGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="admin-analytics-card">
          <div className="admin-chart-header">
            <div>
              <h3 className="admin-chart-title">
                <LuSquareParking size={16} strokeWidth={1.75} className="ui-icon" />
                <span>Bay utilization &amp; status</span>
              </h3>
              <p className="admin-chart-subtitle">Live distribution across {analytics.totalSlots} bays</p>
            </div>
            <span className="status-badge tabular-nums">{analytics.activeUsageRate}% active</span>
          </div>
          <div className="admin-chart-canvas">
            {analytics.slotStatusData.length === 0 ? (
              <div className="admin-chart-empty">No parking bays available yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height={235}>
                <PieChart>
                  <Pie
                    data={analytics.slotStatusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={56}
                    outerRadius={84}
                    paddingAngle={3}
                  >
                    {analytics.slotStatusData.map((entry) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#94a3b8'} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip suffix=" bays" />} />
                  <Legend verticalAlign="bottom" height={28} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="admin-analytics-card">
          <div className="admin-chart-header">
            <div>
              <h3 className="admin-chart-title">
                <LuStar size={16} strokeWidth={1.75} className="ui-icon" />
                <span>Feedback rating breakdown</span>
              </h3>
              <p className="admin-chart-subtitle">Driver review scores from 1 to 5 stars</p>
            </div>
            <span className="status-badge tabular-nums">
              {analytics.avgRating ? `${analytics.avgRating} avg` : '0 reviews'}
            </span>
          </div>
          <div className="admin-chart-canvas">
            <ResponsiveContainer width="100%" height={235}>
              <BarChart
                data={analytics.feedbackDistributionData}
                margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="rating" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="reviews" name="Reviews" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="admin-analytics-card">
          <div className="admin-chart-header">
            <div>
              <h3 className="admin-chart-title">
                <LuCar size={16} strokeWidth={1.75} className="ui-icon" />
                <span>Sessions &amp; fleet by vehicle type</span>
              </h3>
              <p className="admin-chart-subtitle">Reservation history vs registered vehicles</p>
            </div>
            <span className="status-badge tabular-nums">{vehicles.length} vehicles</span>
          </div>
          <div className="admin-chart-canvas">
            {analytics.vehicleTypeData.length === 0 ? (
              <div className="admin-chart-empty">No vehicle or session activity recorded yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height={235}>
                <BarChart
                  data={analytics.vehicleTypeData}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="type" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend verticalAlign="bottom" height={28} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="sessions" name="Sessions" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="vehicles" name="Vehicles" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Operational Insights Row: Recent Feedback + Reservations/Violations/Top Bays */}
      <div className="admin-insights-grid">
        <div className="admin-analytics-card">
          <div className="admin-chart-header">
            <div>
              <h3 className="admin-chart-title">
                <LuMessageSquare size={16} strokeWidth={1.75} className="ui-icon" />
                <span>Recent driver feedback</span>
              </h3>
              <p className="admin-chart-subtitle">Latest comments and star ratings</p>
            </div>
            <button
              type="button"
              className="admin-inline-link"
              onClick={() => onNavigate('/admin/feedback')}
            >
              <span>View all</span>
              <LuArrowRight size={14} strokeWidth={1.75} />
            </button>
          </div>

          {analytics.recentFeedback.length === 0 ? (
            <div className="admin-chart-empty">No driver feedback has been submitted yet.</div>
          ) : (
            <div className="admin-feedback-list">
              {analytics.recentFeedback.map((item) => (
                <div key={item.id} className="admin-feedback-item">
                  <div className="admin-feedback-top">
                    <div className="admin-feedback-author">
                      <strong>{item.user?.name || 'Driver'}</strong>
                      {item.reservationHistory?.slotLocation && (
                        <BayPlate code={item.reservationHistory.slotLocation} />
                      )}
                    </div>
                    <div className="admin-feedback-stars" aria-label={`${item.rating} stars`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <LuStar
                          key={star}
                          size={13}
                          strokeWidth={1.5}
                          className={star <= item.rating ? 'star-filled' : 'star-empty'}
                          fill={star <= item.rating ? 'currentColor' : 'none'}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="admin-feedback-comment">
                    {item.comment || 'No additional comment left.'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="admin-analytics-card">
          <div className="admin-chart-header">
            <div>
              <h3 className="admin-chart-title">
                <LuTriangleAlert size={16} strokeWidth={1.75} className="ui-icon" />
                <span>Settlement &amp; top parking bays</span>
              </h3>
              <p className="admin-chart-subtitle">Payment completion, violations, and busiest bays</p>
            </div>
            <button
              type="button"
              className="admin-inline-link"
              onClick={() => onNavigate('/admin/reservations')}
            >
              <span>Manage</span>
              <LuArrowRight size={14} strokeWidth={1.75} />
            </button>
          </div>

          <div className="admin-ops-metrics">
            <div className="admin-ops-progress-block">
              <div className="admin-ops-progress-header">
                <span>Reservation payment settlement</span>
                <strong className="tabular-nums">
                  {analytics.paidPct}% ({analytics.paidReservations}/{reservations.length})
                </strong>
              </div>
              <div className="admin-progress-track">
                <div
                  className="admin-progress-fill"
                  style={{ width: `${analytics.paidPct}%` }}
                />
              </div>
              <div className="admin-ops-submetrics tabular-nums">
                <span>Unpaid: {analytics.unpaidReservations}</span>
                <span>
                  Violations: {analytics.violationCount} ({analytics.totalPenalty} Taka penalty)
                </span>
              </div>
            </div>

            <div className="admin-top-bays">
              <div className="admin-top-bays-title">Most used bays</div>
              {analytics.topBays.length === 0 ? (
                <div className="admin-chart-empty" style={{ minHeight: 90 }}>
                  No reservation history recorded yet.
                </div>
              ) : (
                <div className="admin-top-bays-list">
                  {analytics.topBays.map((bay) => (
                    <div key={bay.location} className="admin-top-bay-row">
                      <BayPlate code={bay.location} />
                      <div className="admin-top-bay-bar-wrap">
                        <div
                          className="admin-top-bay-bar"
                          style={{
                            width: `${Math.max(12, Math.round((bay.sessions / analytics.maxBaySessions) * 100))}%`,
                          }}
                        />
                      </div>
                      <span className="admin-top-bay-count tabular-nums">
                        {bay.sessions} {bay.sessions === 1 ? 'trip' : 'trips'} &bull; {bay.revenue} Taka
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
};

export default AdminAnalytics;
