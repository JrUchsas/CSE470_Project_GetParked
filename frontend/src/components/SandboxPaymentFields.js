import React from 'react';
import { LuCreditCard, LuSmartphone, LuWallet } from 'react-icons/lu';

export const validateSandboxPaymentClient = (paymentMethod, details) => {
  if (paymentMethod === 'Card') {
    const digits = (details.cardNumber || '').replace(/\s+/g, '');
    if (!/^\d{16}$/.test(digits)) {
      return 'Please enter a valid 16-digit card number.';
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test((details.expiry || '').trim())) {
      return 'Please enter card expiry in MM/YY format.';
    }
    if (!/^\d{3,4}$/.test((details.cvc || '').trim())) {
      return 'Please enter a valid 3 or 4 digit CVC.';
    }
  } else if (paymentMethod === 'Mobile Banking') {
    const phone = (details.mobileNumber || '').replace(/[\s-]/g, '');
    if (!/^\d{10,15}$/.test(phone)) {
      return 'Please enter a valid 10-15 digit mobile number.';
    }
    if (!/^\d{4,6}$/.test((details.pin || '').trim())) {
      return 'Please enter a valid 4-6 digit PIN/OTP.';
    }
  }
  return '';
};

const METHODS = [
  { id: 'Card', label: 'Card', icon: <LuCreditCard size={14} strokeWidth={1.6} /> },
  { id: 'Mobile Banking', label: 'bKash / Nagad', icon: <LuSmartphone size={14} strokeWidth={1.6} /> },
  { id: 'Gate Wallet', label: 'Gate Wallet', icon: <LuWallet size={14} strokeWidth={1.6} /> },
];

const SandboxPaymentFields = ({
  paymentMethod,
  onMethodChange,
  paymentDetails,
  onDetailsChange,
  disabled = false,
}) => {
  const fillTestCard = () => {
    onDetailsChange({
      ...paymentDetails,
      cardNumber: '4242 4242 4242 4242',
      expiry: '12/29',
      cvc: '424',
    });
  };

  const fillTestMobile = () => {
    onDetailsChange({
      ...paymentDetails,
      provider: paymentDetails.provider || 'bKash',
      mobileNumber: '01711000001',
      pin: '1234',
    });
  };

  return (
    <div style={{ marginTop: 14 }}>
      <div
        style={{
          fontSize: '12px',
          fontWeight: 600,
          color: 'var(--text-muted)',
          marginBottom: 8,
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
        }}
      >
        Sandbox payment method
      </div>

      <div className="flex gap-2" style={{ marginBottom: 12 }}>
        {METHODS.map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={disabled}
            onClick={() => onMethodChange(m.id)}
            className={`slot-modal-btn ${paymentMethod === m.id ? 'primary' : 'secondary'}`}
            style={{
              minWidth: 0,
              minHeight: 36,
              height: 36,
              padding: '0 10px',
              fontSize: '12.5px',
            }}
          >
            {m.icon}
            <span>{m.label}</span>
          </button>
        ))}
      </div>

      {paymentMethod === 'Card' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="slot-modal-label" htmlFor="sandbox-card-number">
              Card number
            </label>
            <button
              type="button"
              onClick={fillTestCard}
              disabled={disabled}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent)',
                fontSize: '12px',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Use test card
            </button>
          </div>
          <input
            id="sandbox-card-number"
            type="text"
            className="slot-modal-input font-mono"
            placeholder="4242 4242 4242 4242"
            value={paymentDetails.cardNumber || ''}
            onChange={(e) =>
              onDetailsChange({ ...paymentDetails, cardNumber: e.target.value })
            }
            disabled={disabled}
          />
          <div className="flex gap-2">
            <input
              type="text"
              aria-label="Card expiry"
              className="slot-modal-input font-mono"
              placeholder="MM/YY"
              value={paymentDetails.expiry || ''}
              onChange={(e) =>
                onDetailsChange({ ...paymentDetails, expiry: e.target.value })
              }
              disabled={disabled}
            />
            <input
              type="password"
              aria-label="Card CVC"
              className="slot-modal-input font-mono"
              placeholder="CVC"
              value={paymentDetails.cvc || ''}
              onChange={(e) =>
                onDetailsChange({ ...paymentDetails, cvc: e.target.value })
              }
              disabled={disabled}
            />
          </div>
        </div>
      )}

      {paymentMethod === 'Mobile Banking' && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <label className="slot-modal-label" htmlFor="sandbox-mobile-number">
              Wallet account
            </label>
            <button
              type="button"
              onClick={fillTestMobile}
              disabled={disabled}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--accent)',
                fontSize: '12px',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Use test wallet
            </button>
          </div>
          <div className="flex gap-2">
            <select
              aria-label="Mobile banking provider"
              className="slot-modal-input"
              style={{ flex: '0 0 120px' }}
              value={paymentDetails.provider || 'bKash'}
              onChange={(e) =>
                onDetailsChange({ ...paymentDetails, provider: e.target.value })
              }
              disabled={disabled}
            >
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Rocket">Rocket</option>
            </select>
            <input
              id="sandbox-mobile-number"
              type="text"
              className="slot-modal-input font-mono"
              placeholder="017XXXXXXXX"
              value={paymentDetails.mobileNumber || ''}
              onChange={(e) =>
                onDetailsChange({ ...paymentDetails, mobileNumber: e.target.value })
              }
              disabled={disabled}
            />
          </div>
          <input
            type="password"
            aria-label="Mobile banking PIN or OTP"
            className="slot-modal-input font-mono"
            placeholder="4-6 digit PIN / OTP"
            value={paymentDetails.pin || ''}
            onChange={(e) =>
              onDetailsChange({ ...paymentDetails, pin: e.target.value })
            }
            disabled={disabled}
          />
        </div>
      )}

      {paymentMethod === 'Gate Wallet' && (
        <div
          className="modal-notice"
          style={{
            backgroundColor: 'var(--bg-raised)',
            border: '1px solid var(--border-hairline)',
            color: 'var(--text-secondary)',
          }}
        >
          <p style={{ margin: 0 }}>
            Settles immediately from your GetParked prepaid gate wallet and issues an itemized receipt.
          </p>
        </div>
      )}
    </div>
  );
};

export default SandboxPaymentFields;
