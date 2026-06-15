import React, { useState } from 'react';
import './LoginPopup.css';
import { auth } from '../firebase';
import { signInWithEmailAndPassword } from 'firebase/auth';

const AdminLoginPopup = ({ onClose, onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const getFriendlyAuthError = (code) => {
    switch (code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
      case 'auth/invalid-login-credentials':
        return 'Invalid email or password.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/too-many-requests':
        return 'Too many failed attempts. Please try again later.';
      default:
        return 'Login failed. Please try again.';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    try {
      setLoading(true);
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      if (onLoginSuccess) {
        onLoginSuccess({ role: 'admin', email: trimmedEmail });
      } else {
        onClose?.();
      }
    } catch (err) {
      setError(getFriendlyAuthError(err?.code));
      console.error('Admin login failed:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="popup-overlay">
      <div className="popup-container">
        <button
          type="button"
          className="popup-close-x"
          onClick={() => onClose?.()}
          aria-label="Close"
          title="Close"
        >
          X
        </button>

        <button
          type="button"
          className="popup-back-button"
          onClick={() => onClose?.()}
          aria-label="Back"
          title="Back"
        >
          ←
        </button>

        <h2>Admin Login</h2>


        <form onSubmit={handleSubmit} className="popup-form">
          <input
            type="email"
            placeholder="Admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="popup-input"
          />

          <input
            type="password"
            placeholder="Admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="popup-input"
          />

          {error && <div className="error-message">{error}</div>}

          <div className="popup-buttons-row">
            <button type="submit" className="popup-button" disabled={loading}>
              {loading ? 'Logging in...' : 'Log In'}
            </button>
          </div>
        </form>

        <div className="popup-buttons-row" style={{ marginTop: 10, justifyContent: 'center' }}>
          <button
            type="button"
            className="popup-guest-button"
            style={{ background: 'rgba(255,255,255,0.2)' }}
            onClick={() => onClose?.()}
          >
            Cancel
          </button>
        </div>

        <button onClick={onClose} className="popup-close-button" type="button">
          Close
        </button>
      </div>
    </div>
  );
};

export default AdminLoginPopup;

