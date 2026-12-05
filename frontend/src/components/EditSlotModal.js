import React, { useState } from 'react';
import { LuPencil, LuMapPin, LuClock, LuX } from 'react-icons/lu';
import { getVehicleIcon, formatVehicleType, BayPlate } from './VehicleIcons';
import DateTimePicker from './DateTimePicker';
import '../styles/custom-slotmodal.css';

const EditSlotModal = ({ slot, onClose, onUpdate, onDelete, actionLoading }) => {
  const [location, setLocation] = useState(slot.location || '');
  const [address, setAddress] = useState(slot.address || '');
  const [type, setType] = useState(slot.type || 'car');
  const [status, setStatus] = useState(slot.status || 'Available');
  const [bookingStart, setBookingStart] = useState(slot.bookingStart || '');
  const [bookingEnd, setBookingEnd] = useState(slot.bookingEnd || '');

  const handleUpdate = (e) => {
    e.preventDefault();
    onUpdate({
      ...slot,
      location,
      address,
      type,
      status,
      bookingStart: bookingStart || null,
      bookingEnd: bookingEnd || null,
    });
  };

  const isReserved = slot.status === 'Reserved';
  const isOccupied = slot.status === 'Occupied';

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="slot-modal-close" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            <div className="slot-location-container">
              <div className="slot-modal-icon-wrapper">
                <LuPencil size={16} strokeWidth={1.5} />
              </div>
              <BayPlate code={slot.location} status={slot.status} />
              <span className={`slot-status-badge ${isReserved ? 'reserved' : 'available'}`}>
                {slot.status}
              </span>
            </div>
            <h3 className="slot-modal-title">Edit bay</h3>
            <p className="slot-modal-subtitle">
              Modify {formatVehicleType(slot.type)} bay configuration
            </p>
          </div>

          <form onSubmit={handleUpdate} className="slot-modal-form">
            <div className="form-group">
              <label htmlFor="location" className="slot-modal-label">
                <LuMapPin size={15} strokeWidth={1.5} className="ui-icon" />
                <span>Bay code</span>
              </label>
              <input
                type="text"
                id="location"
                className="slot-modal-input font-mono"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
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
                className="slot-modal-input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Level 1, North Wing — Gulshan-2"
              />
            </div>

            {!isOccupied && (
              <div className="form-group">
                <label htmlFor="slot-status" className="slot-modal-label">
                  <span>Bay status</span>
                </label>
                <select
                  id="slot-status"
                  className="slot-modal-input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="Available">Available</option>
                  {isReserved && <option value="Reserved">Reserved</option>}
                  <option value="Maintenance">Maintenance (Closed)</option>
                </select>
              </div>
            )}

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
                <option value="car">Car</option>
                <option value="bike">Bike</option>
                <option value="suv">SUV</option>
                <option value="van">Van</option>
                <option value="minibus">Minibus</option>
              </select>
            </div>

            {isReserved && (
              <>
                <div className="form-group">
                  <DateTimePicker
                    value={bookingStart}
                    onChange={setBookingStart}
                    label="Booking start"
                    icon={<LuClock size={16} strokeWidth={1.5} />}
                    placeholder="Select booking start time"
                  />
                </div>

                <div className="form-group">
                  <DateTimePicker
                    value={bookingEnd}
                    onChange={setBookingEnd}
                    label="Booking end"
                    icon={<LuClock size={16} strokeWidth={1.5} />}
                    minDateTime={bookingStart}
                    placeholder="Select booking end time"
                  />
                </div>
              </>
            )}

            <div className="slot-modal-actions">
              <div className="action-buttons-group">
                <button type="submit" className="slot-modal-btn primary" disabled={actionLoading}>
                  {actionLoading ? 'Updating...' : 'Save changes'}
                </button>

                <button
                  type="button"
                  className="slot-modal-btn danger"
                  onClick={() => onDelete(slot.id)}
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Deleting...' : 'Delete'}
                </button>

                <button type="button" className="slot-modal-btn secondary" onClick={onClose}>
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

export default EditSlotModal;
