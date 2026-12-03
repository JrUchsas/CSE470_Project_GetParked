import React, { useState, useEffect, useCallback } from 'react';
import { LuCar, LuPlus, LuX } from 'react-icons/lu';
import { getVehiclesByOwner, deleteVehicle } from '../services/api';
import VehicleForm from '../components/VehicleForm';
import { getVehicleIcon, formatVehicleType } from '../components/VehicleIcons';

const VehiclePage = () => {
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const loggedInUser = localStorage.getItem('user');
    if (loggedInUser) {
      try {
        const foundUser = JSON.parse(loggedInUser);
        setUser(foundUser);
      } catch (e) {
        localStorage.removeItem('user');
      }
    }
  }, []);

  const fetchVehicles = useCallback(async () => {
    if (!user) return;
    try {
      const response = await getVehiclesByOwner(user.id);
      setVehicles(response || []);
    } catch (error) {
      setVehicles([]);
    }
  }, [user]);

  useEffect(() => {
    fetchVehicles();
  }, [fetchVehicles]);

  const handleEdit = (vehicle) => {
    setSelectedVehicle(vehicle);
    setIsModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this vehicle?')) return;
    try {
      await deleteVehicle(id);
      fetchVehicles();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to delete vehicle.');
    }
  };

  const handleModalClose = () => {
    setSelectedVehicle(null);
    setIsModalOpen(false);
    fetchVehicles();
  };

  const handleSave = () => {
    setSelectedVehicle(null);
    setIsModalOpen(false);
    fetchVehicles();
  };

  return (
    <div className="modern-homepage-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuCar size={24} strokeWidth={1.5} />
            </span>
            Vehicles
          </h1>
          <p className="homepage-subtitle">
            Register and maintain vehicles linked to your driver account
          </p>
        </div>

        <button
          onClick={() => {
            setSelectedVehicle(null);
            setIsModalOpen(true);
          }}
          className="retry-button"
        >
          <LuPlus size={16} strokeWidth={1.5} />
          <span>Add vehicle</span>
        </button>
      </div>

      {vehicles.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <LuCar size={20} strokeWidth={1.5} />
          </div>
          <h3 className="empty-title">No vehicles registered</h3>
          <p className="empty-description">
            Add a vehicle so you can reserve matching parking bays.
          </p>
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
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => (
                  <tr key={vehicle.id}>
                    <td className="font-mono" style={{ fontWeight: 500 }}>
                      {vehicle.licensePlate || ''}
                    </td>
                    <td>{vehicle.model || ''}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        {vehicle.type && getVehicleIcon(vehicle.type)}
                        <span>{vehicle.type ? formatVehicleType(vehicle.type) : ''}</span>
                      </div>
                    </td>
                    <td>{vehicle.color || ''}</td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleEdit(vehicle)}
                          className="admin-btn update"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(vehicle.id)}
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

      {isModalOpen && (
        <div className="slot-modal-overlay" onClick={handleModalClose}>
          <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={handleModalClose}
              className="slot-modal-close"
              aria-label="Close modal"
            >
              <LuX size={16} strokeWidth={1.5} />
            </button>
            <div className="slot-modal-content">
              <VehicleForm
                vehicle={selectedVehicle}
                onSave={handleSave}
                onCancel={handleModalClose}
                ownerId={user?.id}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VehiclePage;
