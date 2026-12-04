import React, { useState, useEffect, useRef, useCallback } from 'react';
import { LuX } from 'react-icons/lu';
import { acceptShareRequest, rejectShareRequest, sendShareMessage, getShareMessages } from '../services/api';
import { BayPlate } from './VehicleIcons';

const ShareRequestDetailsModal = ({ request, user, onClose }) => {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);

  const isOriginalUser = request.originalUserId === user.id;

  const fetchMessages = useCallback(async (isInitial = false) => {
    if (isInitial) {
      setLoadingMessages(true);
    }
    try {
      const msgs = await getShareMessages(request.id);
      setMessages(msgs);
    } catch (err) {
      setError('Failed to load messages.');
    } finally {
      if (isInitial) {
        setLoadingMessages(false);
      }
    }
  }, [request.id]);

  useEffect(() => {
    fetchMessages(true);
    const interval = setInterval(() => fetchMessages(false), 5000);
    return () => clearInterval(interval);
  }, [fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;

    setSendingMessage(true);
    try {
      await sendShareMessage(request.id, { content: newMessage });
      setNewMessage('');
      fetchMessages(false);
    } catch (err) {
      setError('Failed to send message.');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleAccept = async () => {
    setActionLoading(true);
    setError('');
    try {
      await acceptShareRequest(request.id);
      window.dispatchEvent(new Event('slotsUpdated'));
      window.dispatchEvent(new Event('shareRequestsUpdated'));
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to accept request.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    setActionLoading(true);
    setError('');
    try {
      await rejectShareRequest(request.id);
      window.dispatchEvent(new Event('shareRequestsUpdated'));
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reject request.');
    } finally {
      setActionLoading(false);
    }
  };

  const formatDateTime = (dateTime) => {
    if (!dateTime) return 'N/A';
    return new Date(dateTime).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal-card" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="slot-modal-close" aria-label="Close modal">
          <LuX size={16} strokeWidth={1.5} />
        </button>

        <div className="slot-modal-content">
          <div className="slot-modal-header">
            {request.slot?.location && <BayPlate code={request.slot.location} />}
            <h2 className="slot-modal-title">Share request details</h2>
          </div>

          {error && (
            <div className="modal-notice danger" style={{ marginBottom: 16 }}>
              {error}
            </div>
          )}

          <div className="reservation-info" style={{ marginBottom: 16 }}>
            <div className="reservation-item">
              <span className="reservation-label">Original driver</span>
              <span className="reservation-value">{request.originalUser?.name || 'N/A'}</span>
            </div>
            <div className="reservation-item">
              <span className="reservation-label">Requester</span>
              <span className="reservation-value">{request.requester?.name || 'N/A'}</span>
            </div>
            <div className="reservation-item">
              <span className="reservation-label">Requested time</span>
              <span className="reservation-value">
                {formatDateTime(request.requestedStartTime)} — {formatDateTime(request.requestedEndTime)}
              </span>
            </div>
            <div className="reservation-item">
              <span className="reservation-label">Status</span>
              <span className="reservation-value">{request.status}</span>
            </div>
            {request.initialMessage && (
              <div className="reservation-item">
                <span className="reservation-label">Note</span>
                <span className="reservation-value">{request.initialMessage}</span>
              </div>
            )}
            {request.rejectionMessage && (
              <div className="reservation-item">
                <span className="reservation-label">Decline reason</span>
                <span className="reservation-value">{request.rejectionMessage}</span>
              </div>
            )}
          </div>

          <div
            style={{
              height: 200,
              overflowY: 'auto',
              border: '1px solid var(--border-hairline)',
              borderRadius: 'var(--radius-md)',
              padding: 12,
              marginBottom: 12,
              backgroundColor: 'var(--bg-page)',
            }}
          >
            {loadingMessages ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Loading messages</div>
            ) : messages.length === 0 ? (
              <div style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No messages yet</div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    marginBottom: 8,
                    textAlign: msg.senderId === user.id ? 'right' : 'left',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: msg.senderId === user.id ? 'var(--accent)' : 'var(--bg-raised)',
                      color: msg.senderId === user.id ? '#ffffff' : 'var(--text-primary)',
                      fontSize: '13px',
                    }}
                  >
                    <strong>{msg.sender?.name || 'Unknown'}:</strong> {msg.content}
                  </span>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: 2 }}>
                    {formatDateTime(msg.createdAt)}
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {(request.status === 'PENDING' || request.status === 'ACCEPTED') && (
            <form onSubmit={handleSendMessage} className="flex gap-2" style={{ marginBottom: 16 }}>
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Write a message"
                className="slot-modal-input"
                disabled={sendingMessage}
              />
              <button
                type="submit"
                className="slot-modal-btn primary"
                style={{ flex: '0 0 auto', minWidth: 88 }}
                disabled={sendingMessage}
              >
                {sendingMessage ? 'Sending...' : 'Send'}
              </button>
            </form>
          )}

          {isOriginalUser && request.status === 'PENDING' && (
            <>
              <div
                className="modal-notice"
                style={{
                  marginBottom: 12,
                  backgroundColor: 'var(--bg-raised)',
                  border: '1px solid var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <p style={{ margin: 0 }}>
                  Agreeing removes your reservation on this bay and assigns it to{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {request.requester?.name || 'the requester'}
                  </strong>.
                </p>
              </div>
              <div className="action-buttons-group">
                <button
                  onClick={handleAccept}
                  className="slot-modal-btn primary"
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Assigning...' : 'Agree & assign slot'}
                </button>
                <button
                  onClick={handleReject}
                  className="slot-modal-btn danger"
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Declining...' : 'Decline'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShareRequestDetailsModal;
