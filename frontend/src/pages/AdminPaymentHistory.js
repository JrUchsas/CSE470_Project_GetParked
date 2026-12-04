import React, { useState, useEffect } from 'react';
import {
  LuReceipt,
  LuSearch,
  LuDownload,
  LuTriangleAlert,
  LuX,
  LuCircleDollarSign,
  LuFileText,
  LuCalendar,
} from 'react-icons/lu';
import { getAllPaymentInvoices, getPaymentStatistics } from '../services/api';
import { downloadInvoice } from '../utils/invoiceDownload';
import { downloadCsv } from '../utils/csvExport';
import { getVehicleIcon, formatVehicleType, BayPlate } from '../components/VehicleIcons';
import '../styles/custom-admin.css';

const AdminPaymentHistory = () => {
  const [paymentInvoices, setPaymentInvoices] = useState([]);
  const [statistics, setStatistics] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  useEffect(() => {
    fetchPaymentData();
  }, []);

  const fetchPaymentData = async () => {
    try {
      setLoading(true);
      const [invoicesData, statsData] = await Promise.all([
        getAllPaymentInvoices(),
        getPaymentStatistics(),
      ]);
      setPaymentInvoices(invoicesData);
      setStatistics(statsData);
      setError('');
    } catch (err) {
      setError('Failed to load payment data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (dateTime) => {
    if (!dateTime) return 'N/A';
    return new Date(dateTime).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatDuration = (minutes) => {
    if (!minutes) return 'N/A';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  };

  const filteredInvoices = paymentInvoices.filter(
    (invoice) =>
      invoice.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.vehiclePlate.toLowerCase().includes(searchTerm.toLowerCase()) ||
      invoice.slotLocation.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="admin-dashboard-container">
        <div className="loading-container">
          <div className="loading-spinner-modern"></div>
          <span className="loading-text">Loading payment history</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-dashboard-container">
        <div className="error-container">
          <div className="error-icon">
            <LuTriangleAlert size={24} strokeWidth={1.5} />
          </div>
          <h3 className="error-title">Error</h3>
          <p className="error-message">{error}</p>
          <button onClick={fetchPaymentData} className="retry-button">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuReceipt size={24} strokeWidth={1.5} />
            </span>
            Payment history
          </h1>
          <p className="homepage-subtitle">
            Revenue overview and issued payment invoices
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card accent-available">
          <div className="stat-content">
            <span className="stat-label">Total revenue</span>
            <h3 className="stat-value">{statistics.totalRevenue || 0} Taka</h3>
          </div>
          <div className="stat-icon-badge available" aria-hidden="true">
            <LuCircleDollarSign size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div className="stat-card accent-total">
          <div className="stat-content">
            <span className="stat-label">Total invoices</span>
            <h3 className="stat-value">{statistics.totalInvoices || 0}</h3>
          </div>
          <div className="stat-icon-badge total" aria-hidden="true">
            <LuFileText size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div className="stat-card accent-reserved">
          <div className="stat-content">
            <span className="stat-label">Today revenue</span>
            <h3 className="stat-value">{statistics.todayRevenue || 0} Taka</h3>
          </div>
          <div className="stat-icon-badge reserved" aria-hidden="true">
            <LuCalendar size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div className="stat-card accent-total">
          <div className="stat-content">
            <span className="stat-label">Today invoices</span>
            <h3 className="stat-value">{statistics.todayInvoices || 0}</h3>
          </div>
          <div className="stat-icon-badge total" aria-hidden="true">
            <LuReceipt size={18} strokeWidth={1.75} />
          </div>
        </div>
      </div>

      <div className="admin-controls" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div className="search-container">
          <LuSearch size={16} strokeWidth={1.5} className="search-icon" />
          <input
            type="text"
            placeholder="Search invoices, drivers, plates, bays"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <button
          type="button"
          className="admin-btn update"
          disabled={filteredInvoices.length === 0}
          onClick={() =>
            downloadCsv(
              `getparked-payment-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
              [
                'Invoice Number',
                'Driver Name',
                'Driver Email',
                'Vehicle Plate',
                'Vehicle Type',
                'Bay',
                'Duration (min)',
                'Parking Fee (Taka)',
                'Online Fee (Taka)',
                'Penalty Fee (Taka)',
                'Total Amount (Taka)',
                'Payment Method',
                'Transaction ID',
                'Payment Date',
              ],
              filteredInvoices.map((inv) => [
                inv.invoiceNumber,
                inv.userName,
                inv.userEmail,
                inv.vehiclePlate,
                inv.vehicleType,
                inv.slotLocation,
                inv.duration,
                inv.parkingFee,
                inv.onlineReservationFee,
                inv.penaltyFee || 0,
                inv.totalAmount,
                inv.paymentMethod || 'Online',
                inv.transactionId || '',
                formatDateTime(inv.paymentDate),
              ])
            )
          }
        >
          <LuDownload size={14} strokeWidth={1.75} />
          <span>Export CSV</span>
        </button>
      </div>

      <div className="admin-card">
        <div className="overflow-x-auto w-full">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Driver</th>
                <th>Vehicle</th>
                <th>Bay</th>
                <th>Duration</th>
                <th>Amount</th>
                <th>Payment date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan="8" className="no-data">
                    {searchTerm ? 'No invoices match your search.' : 'No payment invoices found.'}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className="font-mono" style={{ fontSize: '13px', fontWeight: 500 }}>
                      {invoice.invoiceNumber}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{invoice.userName}</div>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {invoice.userEmail}
                      </div>
                    </td>
                    <td>
                      <div className="font-mono" style={{ fontSize: '13px', fontWeight: 500 }}>
                        {invoice.vehiclePlate}
                      </div>
                      <div className="flex items-center gap-1" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                        {getVehicleIcon(invoice.vehicleType)}
                        <span>{formatVehicleType(invoice.vehicleType)}</span>
                      </div>
                    </td>
                    <td>
                      <BayPlate code={invoice.slotLocation} />
                    </td>
                    <td>{formatDuration(invoice.duration)}</td>
                    <td style={{ fontWeight: 500, color: 'var(--status-available)' }}>
                      {invoice.totalAmount} Taka
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                      {formatDateTime(invoice.paymentDate)}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        onClick={() => setSelectedInvoice(invoice)}
                        className="admin-btn update"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedInvoice && (
        <div className="slot-modal-overlay" onClick={() => setSelectedInvoice(null)}>
          <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setSelectedInvoice(null)}
              className="slot-modal-close"
              aria-label="Close modal"
            >
              <LuX size={16} strokeWidth={1.5} />
            </button>
            <div className="slot-modal-content">
              <div className="slot-modal-header">
                <div className="slot-modal-icon-wrapper">
                  <LuReceipt size={18} strokeWidth={1.5} />
                </div>
                <h3 className="slot-modal-title">Payment invoice</h3>
                <p className="slot-modal-subtitle">Itemized receipt and fee breakdown</p>
              </div>
              <div className="invoice-details">
                <div className="invoice-header-info">
                  <h3>{selectedInvoice.invoiceNumber}</h3>
                  <p>Paid {formatDateTime(selectedInvoice.paymentDate)}</p>
                </div>
                <div className="invoice-section">
                  <h4>Driver</h4>
                  <p><strong>Name:</strong> {selectedInvoice.userName}</p>
                  <p><strong>Email:</strong> {selectedInvoice.userEmail}</p>
                  {selectedInvoice.userContact && (
                    <p><strong>Contact:</strong> {selectedInvoice.userContact}</p>
                  )}
                </div>
                <div className="invoice-section">
                  <h4>Vehicle</h4>
                  <p><strong>License plate:</strong> <span className="font-mono">{selectedInvoice.vehiclePlate}</span></p>
                  <p><strong>Model:</strong> {selectedInvoice.vehicleModel}</p>
                  <p><strong>Type:</strong> {formatVehicleType(selectedInvoice.vehicleType)}</p>
                </div>
                <div className="invoice-section">
                  <h4>Session</h4>
                  <p><strong>Bay:</strong> <span className="font-mono">{selectedInvoice.slotLocation}</span></p>
                  <p><strong>Check-in:</strong> {formatDateTime(selectedInvoice.checkInTime)}</p>
                  <p><strong>Check-out:</strong> {formatDateTime(selectedInvoice.checkOutTime)}</p>
                  <p><strong>Duration:</strong> {formatDuration(selectedInvoice.duration)}</p>
                </div>
                <div className="invoice-section">
                  <h4>Charges</h4>
                  <div className="fee-breakdown">
                    <div className="fee-row">
                      <span>Parking fee ({selectedInvoice.hourlyRate} Taka/hr)</span>
                      <span>{selectedInvoice.parkingFee} Taka</span>
                    </div>
                    <div className="fee-row">
                      <span>Online reservation fee</span>
                      <span>{selectedInvoice.onlineReservationFee} Taka</span>
                    </div>
                    {selectedInvoice.penaltyFee > 0 && (
                      <div className="fee-row" style={{ color: 'var(--status-occupied)' }}>
                        <span>Violation fee</span>
                        <span>{selectedInvoice.penaltyFee} Taka</span>
                      </div>
                    )}
                    <div className="fee-row total">
                      <span>Total amount</span>
                      <span>{selectedInvoice.totalAmount} Taka</span>
                    </div>
                  </div>
                </div>
                <div className="invoice-section">
                  <h4>Payment</h4>
                  <p><strong>Method:</strong> {selectedInvoice.paymentMethod}</p>
                  <p><strong>Status:</strong> <span className="status-paid">{selectedInvoice.paymentStatus}</span></p>
                </div>
              </div>
              <div className="slot-modal-actions">
                <button
                  className="slot-modal-btn primary"
                  onClick={() => downloadInvoice(selectedInvoice)}
                >
                  <LuDownload size={15} strokeWidth={1.5} />
                  <span>Download invoice</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPaymentHistory;
