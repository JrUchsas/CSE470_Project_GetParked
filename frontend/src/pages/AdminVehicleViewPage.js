import React, { useState, useEffect } from 'react';
import { LuCar, LuX } from 'react-icons/lu';
import { getAllVehicles, deleteVehicle } from '../services/api';
import VehicleForm from '../components/VehicleForm';
import { getVehicleIcon, formatVehicleType } from '../components/VehicleIcons';

const AdminVehicleViewPage = () => {
  const [vehicles, setVehicles] = useState([]);
  const [editingVehicle, setEditingVehicle] = useState(null);

  const fetchAllVehicles = async () => {
    try {
      const response = await getAllVehicles();
      setVehicles(response || []);
    } catch (error) {
      setVehicles([]);
    }
  };

  useEffect(() => {
    fetchAllVehicles();
  }, []);

  const handleDeleteVehicle = async (id) => {
    if (window.confirm('Are you sure you want to delete this vehicle?')) {
      try {
        await deleteVehicle(id);
        fetchAllVehicles();
      } catch (err) {
        alert('Failed to delete vehicle.');
      }
    }
  };

  return (
    <div className="admin-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuCar size={24} strokeWidth={1.5} />
            </span>
            Registered vehicles
          </h1>
          <p className="homepage-subtitle">
            View and manage all vehicles registered in the system
          </p>
        </div>
      </div>

      {vehicles.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <LuCar size={20} strokeWidth={1.5} />
          </div>
          <h3 className="empty-title">No vehicles registered</h3>
          <p className="empty-description">No vehicles are currently registered in the system.</p>
        </div>
      ) : (
        <div className="admin-card">
          <div className="overflow-x-auto w-full">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>License plate</th>
                  <th>Model</th>
                  <th>Type</th>
                  <th>Color</th>
                  <th>Owner</th>
                  <th>Owner email</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => (
                  <tr key={vehicle.id}>
                    <td className="font-mono" style={{ fontWeight: 500 }}>
                      {vehicle.licensePlate}
                    </td>
                    <td>{vehicle.model}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        {vehicle.type && getVehicleIcon(vehicle.type)}
                        <span>{vehicle.type ? formatVehicleType(vehicle.type) : ''}</span>
                      </div>
                    </td>
                    <td>{vehicle.color}</td>
                    <td>{vehicle.owner ? vehicle.owner.name : 'N/A'}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {vehicle.owner ? vehicle.owner.email : 'N/A'}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setEditingVehicle(vehicle)}
                          className="admin-btn update"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteVehicle(vehicle.id)}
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
      )}

      {editingVehicle && (
        <div className="slot-modal-overlay" onClick={() => setEditingVehicle(null)}>
          <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setEditingVehicle(null)}
              className="slot-modal-close"
              aria-label="Close modal"
            >
              <LuX size={16} strokeWidth={1.5} />
            </button>
            <div className="slot-modal-content">
              <VehicleForm
                vehicle={editingVehicle}
                onSave={() => {
                  setEditingVehicle(null);
                  fetchAllVehicles();
                }}
                onCancel={() => setEditingVehicle(null)}
                ownerId={editingVehicle.ownerId}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminVehicleViewPage;
