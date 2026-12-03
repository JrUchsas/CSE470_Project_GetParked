import React, { useState, useEffect, useMemo } from 'react';
import { LuStar, LuTriangleAlert } from 'react-icons/lu';
import { getAllFeedback } from '../services/api';
import '../styles/custom-admin.css';

const StarRating = ({ rating }) => (
  <div className="flex items-center gap-1" aria-label={`${rating} out of 5 stars`}>
    {[...Array(5)].map((_, i) => (
      <LuStar
        key={i}
        size={15}
        strokeWidth={1.5}
        className={i < rating ? 'star-filled' : 'star-empty'}
        fill={i < rating ? 'currentColor' : 'none'}
      />
    ))}
  </div>
);

const AdminFeedback = () => {
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortConfig, setSortConfig] = useState({ key: 'createdAt', direction: 'desc' });

  useEffect(() => {
    const fetchFeedback = async () => {
      try {
        setLoading(true);
        const data = await getAllFeedback();
        setFeedback(data);
      } catch (err) {
        setError('Failed to load feedback.');
      } finally {
        setLoading(false);
      }
    };
    fetchFeedback();
  }, []);

  const sortedFeedback = useMemo(() => {
    const sortableItems = [...feedback];
    if (sortConfig !== null) {
      sortableItems.sort((a, b) => {
        const valA = sortConfig.key === 'user' ? (a.user?.name || '').toLowerCase() : a[sortConfig.key];
        const valB = sortConfig.key === 'user' ? (b.user?.name || '').toLowerCase() : b[sortConfig.key];
        if (valA < valB) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (valA > valB) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    return sortableItems;
  }, [feedback, sortConfig]);

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIndicator = (key) => {
    if (sortConfig.key !== key) return '';
    return sortConfig.direction === 'asc' ? ' ↑' : ' ↓';
  };

  if (loading) {
    return (
      <div className="admin-container">
        <div className="loading-container">
          <div className="loading-spinner-modern"></div>
          <span className="loading-text">Loading feedback</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-container">
        <div className="error-container">
          <div className="error-icon">
            <LuTriangleAlert size={24} strokeWidth={1.5} />
          </div>
          <h3 className="error-title">Error loading feedback</h3>
          <p className="error-message">{error}</p>
          <button onClick={() => window.location.reload()} className="retry-button">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-container">
      <div className="homepage-header">
        <div className="header-content">
          <h1 className="homepage-title">
            <span className="title-icon">
              <LuStar size={24} strokeWidth={1.5} />
            </span>
            Driver feedback
          </h1>
          <p className="homepage-subtitle">Ratings and comments submitted after check-out</p>
        </div>
      </div>

      <div className="admin-card">
        <div className="overflow-x-auto w-full">
          <table className="admin-table">
            <thead>
              <tr>
                <th className="sortable" onClick={() => requestSort('rating')}>
                  Rating{getSortIndicator('rating')}
                </th>
                <th>Comment</th>
                <th className="sortable" onClick={() => requestSort('user')}>
                  Driver{getSortIndicator('user')}
                </th>
                <th className="sortable" onClick={() => requestSort('createdAt')}>
                  Date{getSortIndicator('createdAt')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedFeedback.length === 0 ? (
                <tr>
                  <td colSpan="4" className="no-data">
                    No feedback submitted yet.
                  </td>
                </tr>
              ) : (
                sortedFeedback.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <StarRating rating={item.rating} />
                    </td>
                    <td>
                      {item.comment || (
                        <span style={{ color: 'var(--text-muted)' }}>No comment</span>
                      )}
                    </td>
                    <td style={{ fontWeight: 500 }}>{item.user?.name || 'N/A'}</td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                      {new Date(item.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminFeedback;
