import React, { useState, useEffect } from 'react';
import { LuPlus, LuMapPin, LuX } from 'react-icons/lu';
import { getVehicleIcon } from './VehicleIcons';
import { getSlots } from '../services/api';

const CreateSlotModal = ({ onClose, onCreateSlot }) => {
  const [slotData, setSlotData] = useState({
    location: '',
    address: '',
    vehicleType: 'car',
  });
  const [formError, setFormError] = useState('');
  const [existingSlotLocations, setExistingSlotLocations] = useState([]);

  useEffect(() => {
    const fetchExistingSlots = async () => {
      try {
        const response = await getSlots();
        setExistingSlotLocations(response.map((slot) => slot.location));
      } catch (err) {
        // Non-blocking check
      }
    };
    fetchExistingSlots();
    setFormError('');
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setSlotData({
      ...slotData,
      [name]: type === 'checkbox' ? checked : value,
    });
    setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (existingSlotLocations.includes(slotData.location)) {
      setFormError('A bay with this code already exists. Choose a different code.');
      return;
    }

    if (!slotData.location || !slotData.vehicleType) {
      setFormError('Please fill in all required fields.');
      return;
    }

    try {
      await onCreateSlot({ ...slotData });
      setSlotData({ location: '', address: '', vehicleType: 'car' });
      onClose();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to create bay.');
    }
  };

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="slot-modal-close" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <div className="slot-modal-icon-wrapper">
              <LuPlus size={16} strokeWidth={1.5} />
            </div>
            <h3 className="slot-modal-title">Create bay</h3>
            <p className="slot-modal-subtitle">Add a new parking bay to the deck</p>
          </div>

          <form onSubmit={handleSubmit} className="slot-modal-form">
            {formError && <p className="text-danger">{formError}</p>}

            <div className="form-group">
              <label htmlFor="location" className="slot-modal-label">
                <LuMapPin size={15} strokeWidth={1.5} className="ui-icon" />
                <span>Bay code</span>
              </label>
              <input
                type="text"
                id="location"
                name="location"
                value={slotData.location}
                onChange={handleChange}
                className="slot-modal-input font-mono"
                placeholder="A-01"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="address" className="slot-modal-label">
                <LuMapPin size={15} strokeWidth={1.5} className="ui-icon" />
                <span>Parking address / zone</span>
              </label>
              <input
                type="text"
                id="address"
                name="address"
                value={slotData.address}
                onChange={handleChange}
                className="slot-modal-input"
                placeholder="e.g. Level 1, North Wing — Gulshan-2"
              />
            </div>

            <div className="form-group">
              <label htmlFor="vehicleType" className="slot-modal-label">
                {getVehicleIcon(slotData.vehicleType || 'car')}
                <span>Vehicle type</span>
              </label>
              <select
                id="vehicleType"
                name="vehicleType"
                value={slotData.vehicleType}
                onChange={handleChange}
                className="slot-modal-input"
                required
              >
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
                  Create bay
                </button>
                <button type="button" onClick={onClose} className="slot-modal-btn secondary">
                  Cancel
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default CreateSlotModal;
