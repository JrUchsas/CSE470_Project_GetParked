import React, { useState, useEffect, useCallback } from 'react';
import {
  LuUser,
  LuMail,
  LuPhone,
  LuLock,
  LuCar,
  LuReceipt,
  LuCalendar,
  LuCircleCheck,
  LuTrash2,
} from 'react-icons/lu';
import {
  getMyProfile,
  updateMyProfile,
  getMyBookings,
  cancelScheduledBooking,
} from '../services/api';
import { BayPlate, formatVehicleType } from '../components/VehicleIcons';
import '../styles/custom-styles.css';

const ProfilePage = ({ user, onUserUpdate }) => {
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState(user?.name || '');
  const [contact, setContact] = useState(user?.contact || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [cancellingBookingId, setCancellingBookingId] = useState(null);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [passwordFieldsUnlocked, setPasswordFieldsUnlocked] = useState(false);

  const unlockPasswordField = (e) => {
    e.currentTarget.readOnly = false;
    if (!passwordFieldsUnlocked) {
      setPasswordFieldsUnlocked(true);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [profileData, bookingData] = await Promise.all([
        getMyProfile(),
        getMyBookings(),
      ]);
      setProfile(profileData);
      setName(profileData.name || '');
      setContact(profileData.contact || '');
      setBookings(Array.isArray(bookingData) ? bookingData : []);
      setError('');
    } catch (err) {
      setError('Failed to load profile data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (newPassword && newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateMyProfile({
        name,
        contact,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      setSuccessMessage(updated.message || 'Profile updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onUserUpdate?.({
        name: updated.name,
        contact: updated.contact,
      });
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (cancellingBookingId === bookingId) return;
    if (!window.confirm('Cancel this scheduled future booking?')) return;
    setCancellingBookingId(bookingId);
    try {
      await cancelScheduledBooking(bookingId);
      setBookings((prev) => prev.filter((b) => b.id !== bookingId));
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                upcomingBookingsCount: Math.max(0, (prev.stats?.upcomingBookingsCount ?? 1) - 1),
              },
            }
          : prev
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel scheduled booking.');
    } finally {
      setCancellingBookingId(null);
    }
  };

  if (loading) {
    return (
      <div className="modern-homepage-container">
        <div className="loading-container">
          <div className="loading-spinner-modern"></div>
          <span className="loading-text">Loading profile</span>
        </div>
      </div>
    );
  }

  const stats = profile?.stats || {};

  return (
    <div className="modern-homepage-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">Account & profile</h1>
          <p className="homepage-subtitle">
            Manage your driver details, password, and upcoming scheduled bookings
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card accent-total">
          <div className="stat-content">
            <span className="stat-label">Total trips</span>
            <div className="stat-number">{stats.totalTrips ?? 0}</div>
          </div>
          <div className="stat-icon-badge total" aria-hidden="true">
            <LuReceipt size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div className="stat-card accent-available">
          <div className="stat-content">
            <span className="stat-label">Total spent</span>
            <div className="stat-number">{stats.totalSpent ?? 0} Taka</div>
          </div>
          <div className="stat-icon-badge available" aria-hidden="true">
            <LuCircleCheck size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div className="stat-card accent-reserved">
          <div className="stat-content">
            <span className="stat-label">Registered vehicles</span>
            <div className="stat-number">{stats.vehicleCount ?? 0}</div>
          </div>
          <div className="stat-icon-badge reserved" aria-hidden="true">
            <LuCar size={18} strokeWidth={1.75} />
          </div>
        </div>
        <div className="stat-card accent-occupied">
          <div className="stat-content">
            <span className="stat-label">Active / scheduled</span>
            <div className="stat-number">{stats.upcomingBookingsCount ?? 0}</div>
          </div>
          <div className="stat-icon-badge occupied" aria-hidden="true">
            <LuCalendar size={18} strokeWidth={1.75} />
          </div>
        </div>
      </div>

      {error && (
        <div className="modal-notice danger" style={{ marginBottom: 16 }}>
          <p style={{ margin: 0 }}>{error}</p>
        </div>
      )}

      {successMessage && (
        <div className="modal-notice success" style={{ marginBottom: 16 }}>
          <p style={{ margin: 0 }}>{successMessage}</p>
        </div>
      )}

      <div
        className="grid gap-6"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))' }}
      >
        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-hairline)',
            borderRadius: 'var(--radius-xl)',
            padding: 24,
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <h2 className="section-title" style={{ marginBottom: 16 }}>
            Profile & security
          </h2>

          <form onSubmit={handleSaveProfile} className="slot-modal-form" autoComplete="off">
            <div className="form-group">
              <span className="slot-modal-label">
                <LuMail size={15} strokeWidth={1.5} />
                <span>Email</span>
              </span>
              <div className="slot-modal-input-display">
                {profile?.email || 'N/A'}
              </div>
            </div>

            <div className="form-group">
              <label className="slot-modal-label" htmlFor="profile-name">
                <LuUser size={15} strokeWidth={1.5} />
                <span>Full name</span>
              </label>
              <input
                id="profile-name"
                type="text"
                className="slot-modal-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="slot-modal-label" htmlFor="profile-contact">
                <LuPhone size={15} strokeWidth={1.5} />
                <span>Contact number</span>
              </label>
              <input
                id="profile-contact"
                type="text"
                className="slot-modal-input"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="017XXXXXXXX"
              />
            </div>

            <hr style={{ borderColor: 'var(--border-hairline)', margin: '8px 0' }} />

            <div className="form-group">
              <label className="slot-modal-label" htmlFor="profile-current-password">
                <LuLock size={15} strokeWidth={1.5} />
                <span>Current password (optional, to change password)</span>
              </label>
              <input
                id="profile-current-password"
                type="password"
                name="current_password_field"
                className="slot-modal-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="new-password"
                readOnly={!passwordFieldsUnlocked}
                onFocus={unlockPasswordField}
                onMouseDown={unlockPasswordField}
                placeholder="Enter current password"
              />
            </div>

            <div className="form-group">
              <label className="slot-modal-label" htmlFor="profile-new-password">
                <LuLock size={15} strokeWidth={1.5} />
                <span>New password</span>
              </label>
              <input
                id="profile-new-password"
                type="password"
                name="new_password_field"
                className="slot-modal-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                readOnly={!passwordFieldsUnlocked}
                onFocus={unlockPasswordField}
                onMouseDown={unlockPasswordField}
                placeholder="At least 6 characters"
              />
            </div>

            <div className="form-group">
              <label className="slot-modal-label" htmlFor="profile-confirm-password">
                <LuLock size={15} strokeWidth={1.5} />
                <span>Confirm new password</span>
              </label>
              <input
                id="profile-confirm-password"
                type="password"
                name="confirm_password_field"
                className="slot-modal-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                readOnly={!passwordFieldsUnlocked}
                onFocus={unlockPasswordField}
                onMouseDown={unlockPasswordField}
                placeholder="Repeat new password"
              />
            </div>

            <div className="slot-modal-actions">
              <button type="submit" className="slot-modal-btn primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>
        </div>

        <div
          style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-hairline)',
            borderRadius: 'var(--radius-xl)',
            padding: 24,
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <h2 className="section-title" style={{ marginBottom: 16 }}>
            Active & scheduled bookings
          </h2>

          {bookings.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '14px', padding: '16px 0' }}>
              No active or scheduled bookings right now.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {bookings.map((b) => (
                <div
                  key={b.id}
                  style={{
                    padding: 14,
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-page)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2" style={{ marginBottom: 6 }}>
                    <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
                      <BayPlate code={b.slot?.location || 'Bay'} status={b.slot?.status} />
                      <span
                        className={`slot-pill ${
                          b.status === 'ACTIVE' ? 'available' : 'reserved'
                        }`}
                      >
                        {b.status === 'ACTIVE' ? 'Active' : 'Scheduled'}
                      </span>
                      {b.recurrenceGroupId && (
                        <span
                          className="slot-pill"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent-ink)',
                            border: '1px solid #bfdbfe',
                          }}
                        >
                          Recurring
                        </span>
                      )}
                    </div>
                    {b.status === 'SCHEDULED' && (
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(b.id)}
                        disabled={cancellingBookingId === b.id}
                        className="admin-btn delete"
                      >
                        <LuTrash2 size={13} strokeWidth={1.5} />
                        <span>{cancellingBookingId === b.id ? 'Cancelling...' : 'Cancel'}</span>
                      </button>
                    )}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                    {b.vehicle?.licensePlate} ({b.vehicle?.model} —{' '}
                    {formatVehicleType(b.vehicle?.type)})
                  </div>
                  <div
                    className="tabular-nums"
                    style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: 4 }}
                  >
                    {new Date(b.bookingStart).toLocaleString()} —{' '}
                    {new Date(b.bookingEnd).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
