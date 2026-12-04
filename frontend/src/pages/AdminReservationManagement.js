import React, { useState, useEffect } from 'react';
import { LuClipboardList, LuTriangleAlert, LuDownload } from 'react-icons/lu';
import { getAllReservationHistory, updateReservation, deleteReservation } from '../services/api';
import EditReservationModal from '../components/EditReservationModal';
import { BayPlate } from '../components/VehicleIcons';
import { downloadCsv } from '../utils/csvExport';
import '../styles/custom-admin.css';

const AdminReservationManagement = () => {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingReservation, setEditingReservation] = useState(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const fetchReservations = async () => {
    try {
      setLoading(true);
      const data = await getAllReservationHistory();
      setReservations(data);
      setError('');
    } catch (err) {
      setError('Failed to load reservation data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReservations();
  }, []);

  const handleEdit = (reservation) => {
    setEditingReservation(reservation);
    setIsEditModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this reservation?')) {
      try {
        await deleteReservation(id);
        fetchReservations();
      } catch (err) {
        alert('Failed to delete reservation.');
      }
    }
  };

  const handleUpdate = async (updatedReservation) => {
    try {
      await updateReservation(updatedReservation.id, updatedReservation);
      setIsEditModalOpen(false);
      setEditingReservation(null);
      fetchReservations();
    } catch (err) {
      alert('Failed to update reservation.');
    }
  };

  const formatDateTime = (dateStr) => new Date(dateStr).toLocaleString();

  return (
    <div className="admin-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuClipboardList size={24} strokeWidth={1.5} />
            </span>
            Reservations
          </h1>
          <p className="homepage-subtitle">
            Inspect reservation history, violations, and payment status
          </p>
        </div>
        <button
          type="button"
          className="admin-btn update"
          disabled={reservations.length === 0}
          onClick={() =>
            downloadCsv(
              `getparked-reservations-${new Date().toISOString().slice(0, 10)}.csv`,
              [
                'Driver',
                'Vehicle Plate',
                'Vehicle Model',
                'Vehicle Type',
                'Bay',
                'Reserved Start',
                'Reserved End',
                'Duration (min)',
                'Fee (Taka)',
                'Payment Status',
                'Violation Type',
                'Penalty Fee (Taka)',
              ],
              reservations.map((res) => [
                res.user?.name || 'N/A',
                res.vehiclePlate,
                res.vehicleModel,
                res.vehicleType,
                res.slotLocation,
                formatDateTime(res.reservedStart),
                formatDateTime(res.reservedEnd),
                res.duration ?? '',
                res.fee ?? 0,
                res.paymentStatus,
                res.violationType || 'None',
                res.penaltyFee || 0,
              ])
            )
          }
        >
          <LuDownload size={14} strokeWidth={1.75} />
          <span>Export CSV</span>
        </button>
      </div>

      {error && (
        <div className="error-container">
          <div className="error-icon">
            <LuTriangleAlert size={24} strokeWidth={1.5} />
          </div>
          <h3 className="error-title">Error</h3>
          <p className="error-message">{error}</p>
        </div>
      )}

      <div className="admin-card">
        <div className="overflow-x-auto w-full">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Driver</th>
                <th>Vehicle</th>
                <th>Bay</th>
                <th>Booking period</th>
                <th>Payment</th>
                <th>Violation</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="no-data">
                    Loading reservations
                  </td>
                </tr>
              ) : reservations.length === 0 ? (
                <tr>
                  <td colSpan="7" className="no-data">
                    No reservations found.
                  </td>
                </tr>
              ) : (
                reservations.map((res) => (
                  <tr key={res.id}>
                    <td style={{ fontWeight: 500 }}>{res.user?.name || 'N/A'}</td>
                    <td className="font-mono" style={{ fontSize: '13px' }}>
                      {res.vehiclePlate}
                    </td>
                    <td>
                      <BayPlate code={res.slotLocation} />
                    </td>
                    <td style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      {formatDateTime(res.reservedStart)} — {formatDateTime(res.reservedEnd)}
                    </td>
                    <td>
                      <span
                        className={`status-badge ${
                          res.paymentStatus === 'Paid' ? 'paid' : 'not-paid'
                        }`}
                      >
                        {res.paymentStatus}
                      </span>
                    </td>
                    <td>
                      {res.violationType ? (
                        <span style={{ color: 'var(--status-occupied)', fontWeight: 500 }}>
                          {res.violationType} ({res.penaltyFee || 0} Taka)
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>None</span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => handleEdit(res)} className="admin-btn update">
                          Edit
                        </button>
                        <button onClick={() => handleDelete(res.id)} className="admin-btn delete">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isEditModalOpen && editingReservation && (
        <EditReservationModal
          reservation={editingReservation}
          onClose={() => setIsEditModalOpen(false)}
          onUpdate={handleUpdate}
        />
      )}
    </div>
  );
};

export default AdminReservationManagement;
