import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LuUsers, LuTriangleAlert } from 'react-icons/lu';
import { getAllUsers, updateUser, deleteUser } from '../services/api';
import EditUserModal from '../components/EditUserModal';
import '../styles/custom-admin.css';

const AdminUserManagementPage = ({ onLogout }) => {
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [editingUser, setEditingUser] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchUsers = async () => {
    try {
      const response = await getAllUsers();
      setUsers(response || []);
    } catch (err) {
      setError('Could not fetch users.');
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleUpdateUser = async (updatedUser) => {
    setActionLoading(true);
    setError('');
    try {
      const response = await updateUser(updatedUser.id, updatedUser);
      setEditingUser(null);
      fetchUsers();

      const stored = localStorage.getItem('user');
      const loggedInUser = stored ? JSON.parse(stored) : null;
      if (
        loggedInUser &&
        loggedInUser.id === response.id &&
        loggedInUser.role === 'admin' &&
        response.role === 'user'
      ) {
        if (onLogout) {
          onLogout();
        } else {
          localStorage.removeItem('user');
          navigate('/auth');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred while updating user.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async (id) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      setActionLoading(true);
      setError('');
      try {
        await deleteUser(id);
        fetchUsers();
      } catch (err) {
        setError(err.response?.data?.message || 'An error occurred while deleting user.');
      } finally {
        setActionLoading(false);
      }
    }
  };

  return (
    <div className="admin-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuUsers size={24} strokeWidth={1.5} />
            </span>
            Manage users
          </h1>
          <p className="homepage-subtitle">
            View, edit, and remove user accounts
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

      {users.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <LuUsers size={20} strokeWidth={1.5} />
          </div>
          <h3 className="empty-title">No users found</h3>
          <p className="empty-description">There are no registered users in the system.</p>
        </div>
      ) : (
        <div className="admin-card">
          <div className="overflow-x-auto w-full">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Contact</th>
                  <th>Role</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td style={{ fontWeight: 500 }}>{user.name}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{user.email}</td>
                    <td className="font-mono" style={{ fontSize: '13px' }}>
                      {user.contact || 'N/A'}
                    </td>
                    <td>
                      <span className="status-badge" style={{ textTransform: 'capitalize' }}>
                        {user.role}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setEditingUser(user)}
                          className="admin-btn update"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.id)}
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

      {editingUser && (
        <EditUserModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onUpdate={handleUpdateUser}
          actionLoading={actionLoading}
        />
      )}
    </div>
  );
};

export default AdminUserManagementPage;
