import React, { useState, useEffect } from 'react';
import { LuPencil, LuX, LuClock } from 'react-icons/lu';
import DateTimePicker from './DateTimePicker';
import { BayPlate } from './VehicleIcons';
import '../styles/custom-slotmodal.css';

const EditReservationModal = ({ reservation, onClose, onUpdate }) => {
  const [formData, setFormData] = useState({
    reservedStart: '',
    reservedEnd: '',
    checkInTime: '',
    checkOutTime: '',
    duration: '',
    fee: '',
    paymentStatus: '',
    violationType: '',
    penaltyFee: '',
  });

  useEffect(() => {
    if (reservation) {
      setFormData({
        reservedStart: reservation.reservedStart || '',
        reservedEnd: reservation.reservedEnd || '',
        checkInTime: reservation.checkInTime || '',
        checkOutTime: reservation.checkOutTime || '',
        duration: reservation.duration ?? '',
        fee: reservation.fee ?? '',
        paymentStatus: reservation.paymentStatus || 'Not Paid',
        violationType: reservation.violationType || '',
        penaltyFee: reservation.penaltyFee ?? '',
      });
    }
  }, [reservation]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleDateTimeChange = (name, date) => {
    setFormData({ ...formData, [name]: date });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onUpdate({ ...reservation, ...formData });
  };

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
              <BayPlate code={reservation.slotLocation} />
            </div>
            <h2 className="slot-modal-title">Edit reservation</h2>
            <p className="slot-modal-subtitle">
              Vehicle <span className="font-mono">{reservation.vehiclePlate}</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="slot-modal-form">
            <div className="form-group">
              <DateTimePicker
                value={formData.reservedStart}
                onChange={(date) => handleDateTimeChange('reservedStart', date)}
                label="Reserved start"
                icon={<LuClock size={16} strokeWidth={1.5} />}
                placeholder="Select reserved start time"
              />
            </div>
            <div className="form-group">
              <DateTimePicker
                value={formData.reservedEnd}
                onChange={(date) => handleDateTimeChange('reservedEnd', date)}
                label="Reserved end"
                icon={<LuClock size={16} strokeWidth={1.5} />}
                placeholder="Select reserved end time"
              />
            </div>
            <div className="form-group">
              <DateTimePicker
                value={formData.checkInTime}
                onChange={(date) => handleDateTimeChange('checkInTime', date)}
                label="Check-in time"
                icon={<LuClock size={16} strokeWidth={1.5} />}
                placeholder="Select check-in time"
              />
            </div>
            <div className="form-group">
              <DateTimePicker
                value={formData.checkOutTime}
                onChange={(date) => handleDateTimeChange('checkOutTime', date)}
                label="Check-out time"
                icon={<LuClock size={16} strokeWidth={1.5} />}
                placeholder="Select check-out time"
              />
            </div>
            <div className="form-group">
              <label htmlFor="duration" className="slot-modal-label">Duration (minutes)</label>
              <input
                type="number"
                name="duration"
                id="duration"
                value={formData.duration}
                onChange={handleChange}
                className="slot-modal-input font-mono"
              />
            </div>
            <div className="form-group">
              <label htmlFor="fee" className="slot-modal-label">Fee (Taka)</label>
              <input
                type="number"
                name="fee"
                id="fee"
                value={formData.fee}
                onChange={handleChange}
                className="slot-modal-input font-mono"
              />
            </div>
            <div className="form-group">
              <label htmlFor="paymentStatus" className="slot-modal-label">Payment status</label>
              <select
                name="paymentStatus"
                id="paymentStatus"
                value={formData.paymentStatus}
                onChange={handleChange}
                className="slot-modal-input"
              >
                <option value="Paid">Paid</option>
                <option value="Not Paid">Not Paid</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="violationType" className="slot-modal-label">Violation type</label>
              <input
                type="text"
                name="violationType"
                id="violationType"
                value={formData.violationType}
                onChange={handleChange}
                className="slot-modal-input"
              />
            </div>
            <div className="form-group">
              <label htmlFor="penaltyFee" className="slot-modal-label">Penalty fee (Taka)</label>
              <input
                type="number"
                name="penaltyFee"
                id="penaltyFee"
                value={formData.penaltyFee}
                onChange={handleChange}
                className="slot-modal-input font-mono"
              />
            </div>
            <div className="slot-modal-actions">
              <div className="action-buttons-group">
                <button type="submit" className="slot-modal-btn primary">Save changes</button>
                <button type="button" onClick={onClose} className="slot-modal-btn secondary">Cancel</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default EditReservationModal;
