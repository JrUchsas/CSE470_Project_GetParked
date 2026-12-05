import React, { useState, useEffect } from 'react';
import { LuSquareParking, LuTriangleAlert } from 'react-icons/lu';
import { getSlots, updateSlot, deleteSlot } from '../services/api';
import EditSlotModal from '../components/EditSlotModal';
import { getVehicleIcon, formatVehicleType, BayPlate } from '../components/VehicleIcons';
import '../styles/custom-admin.css';

const AdminSlotManagementPage = () => {
  const [slots, setSlots] = useState([]);
  const [editingSlot, setEditingSlot] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchSlots = async () => {
    try {
      const data = await getSlots();
      setSlots(data);
    } catch (err) {
      setError('Could not fetch bays.');
    }
  };

  useEffect(() => {
    fetchSlots();
  }, []);

  const handleUpdateSlot = async (updatedSlot) => {
    setActionLoading(true);
    setError('');
    try {
      await updateSlot(updatedSlot.id, {
        location: updatedSlot.location,
        address: updatedSlot.address,
        type: updatedSlot.type,
        status: updatedSlot.status,
        bookingStart: updatedSlot.bookingStart ? new Date(updatedSlot.bookingStart).toISOString() : null,
        bookingEnd: updatedSlot.bookingEnd ? new Date(updatedSlot.bookingEnd).toISOString() : null,
      });
      setEditingSlot(null);
      fetchSlots();
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteSlot = async (id) => {
    if (window.confirm('Are you sure you want to delete this bay?')) {
      setActionLoading(true);
      try {
        await deleteSlot(id);
        setEditingSlot(null);
        fetchSlots();
      } catch (err) {
        setError('Could not delete bay.');
      } finally {
        setActionLoading(false);
      }
    }
  };

  const formatDuration = (startRaw, endRaw) => {
    const start = new Date(startRaw);
    const end = new Date(endRaw);
    const diffMs = end - start;
    if (diffMs <= 0) return 'Invalid';
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${mins}m`;
  };

  return (
    <div className="admin-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuSquareParking size={24} strokeWidth={1.5} />
            </span>
            Manage bays
          </h1>
          <p className="homepage-subtitle">
            View, edit, and remove parking bay configurations
          </p>
        </div>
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
                <th>Bay</th>
                <th>Vehicle type</th>
                <th>Status</th>
                <th>Booking window</th>
                <th>Assigned driver</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {slots.map((slot) => (
                <tr key={slot.id}>
                  <td>
                    <BayPlate code={slot.location} status={slot.status} />
                    {slot.address && (
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 4 }}>
                        {slot.address}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      {slot.type && getVehicleIcon(slot.type)}
                      <span>{slot.type ? formatVehicleType(slot.type) : 'N/A'}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`slot-status-text ${slot.status?.toLowerCase()}`}>
                      {slot.status}
                    </span>
                  </td>
                  <td>
                    {slot.bookingStart && slot.bookingEnd ? (
                      <div style={{ fontSize: '13px', lineHeight: 1.4 }}>
                        <div>{new Date(slot.bookingStart).toLocaleString()}</div>
                        <div style={{ color: 'var(--text-muted)' }}>
                          to {new Date(slot.bookingEnd).toLocaleString()} ({formatDuration(slot.bookingStart, slot.bookingEnd)})
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>None</span>
                    )}
                  </td>
                  <td>
                    {slot.user && (slot.status === 'Reserved' || slot.status === 'Occupied') ? (
                      <span>
                        {slot.user.name}
                        {slot.status === 'Occupied' && (
                          <span style={{ color: 'var(--text-muted)', fontSize: '12px', marginLeft: 6 }}>
                            (parked)
                          </span>
                        )}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>Unassigned</span>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setEditingSlot(slot)}
                        className="admin-btn update"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteSlot(slot.id)}
                        className="admin-btn delete"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {editingSlot && (
        <EditSlotModal
          slot={editingSlot}
          onClose={() => setEditingSlot(null)}
          onUpdate={handleUpdateSlot}
          onDelete={handleDeleteSlot}
          actionLoading={actionLoading}
        />
      )}
    </div>
  );
};

export default AdminSlotManagementPage;
