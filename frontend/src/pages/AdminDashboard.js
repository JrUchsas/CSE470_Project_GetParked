import React, { useState } from 'react';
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
} from 'react-icons/lu';
import CreateSlotModal from '../components/CreateSlotModal';
import { createSlot } from '../services/api';
import '../styles/custom-admin.css';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const handleCreateSlot = async (slotData) => {
    setError('');
    try {
      await createSlot(slotData);
      setIsCreateModalOpen(false);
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
            Manage parking bays, driver accounts, vehicles, payments, and feedback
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
