import React, { useState, useEffect } from 'react';
import { LuPencil, LuPlus, LuFileText } from 'react-icons/lu';
import { createVehicle, updateVehicle } from '../services/api';
import { getVehicleIcon } from './VehicleIcons';

const VehicleForm = ({ vehicle, ownerId, onSave, onCancel }) => {
  const [licensePlate, setLicensePlate] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [type, setType] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (vehicle) {
      setLicensePlate(vehicle.licensePlate);
      setModel(vehicle.model);
      setColor(vehicle.color);
      setType(vehicle.type);
    } else {
      setLicensePlate('');
      setModel('');
      setColor('');
      setType('');
    }
  }, [vehicle]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const vehicleData = { licensePlate, model, color, type, ownerId };
      if (vehicle) {
        await updateVehicle(vehicle.id, vehicleData);
      } else {
        await createVehicle(vehicleData);
      }
      onSave();
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.response?.data?.message ||
          'Failed to save vehicle. Please check your input.'
      );
    }
  };

  return (
    <>
      <div className="slot-modal-header">
        <div className="slot-modal-icon-wrapper">
          {vehicle ? <LuPencil size={16} strokeWidth={1.5} /> : <LuPlus size={16} strokeWidth={1.5} />}
        </div>
        <h3 className="slot-modal-title">
          {vehicle ? 'Edit vehicle' : 'Add vehicle'}
        </h3>
        <p className="slot-modal-subtitle">
          {vehicle ? 'Update registered vehicle details' : 'Register a vehicle to your account'}
        </p>
      </div>

      {error && (
        <div className="modal-notice danger" style={{ marginBottom: 16 }}>
          <p style={{ margin: 0 }}>{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="slot-modal-form">
        <div className="form-group">
          <label htmlFor="licensePlate" className="slot-modal-label">
            <LuFileText size={15} strokeWidth={1.5} className="ui-icon" />
            <span>License plate</span>
          </label>
          <input
            type="text"
            id="licensePlate"
            className="slot-modal-input font-mono"
            value={licensePlate}
            onChange={(e) => setLicensePlate(e.target.value)}
            placeholder="ABC-123"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="model" className="slot-modal-label">
            <span>Model</span>
          </label>
          <input
            type="text"
            id="model"
            className="slot-modal-input"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="Honda Civic"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="color" className="slot-modal-label">
            <span>Color</span>
          </label>
          <input
            type="text"
            id="color"
            className="slot-modal-input"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            placeholder="Silver"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="type" className="slot-modal-label">
            {getVehicleIcon(type || 'car')}
            <span>Vehicle type</span>
          </label>
          <select
            id="type"
            className="slot-modal-input"
            value={type}
            onChange={(e) => setType(e.target.value)}
            required
          >
            <option value="">Select type</option>
            <option value="car">Car</option>
            <option value="bike">Bike</option>
            <option value="suv">SUV</option>
            <option value="van">Van</option>
            <option value="minibus">Minibus</option>
          </select>
        </div>

        <div className="slot-modal-actions">
          <div className="action-buttons-group">
            <button type="submit" className="slot-modal-btn primary">
              {vehicle ? 'Save changes' : 'Add vehicle'}
            </button>
            <button type="button" onClick={onCancel} className="slot-modal-btn secondary">
              Cancel
            </button>
          </div>
        </div>
      </form>
    </>
  );
};

export default VehicleForm;
