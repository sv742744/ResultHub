import React, { useMemo, useState } from 'react';
import './LoginPopup.css';
import { auth, db } from '../firebase';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { emailToStudentName, emailToStudentRollNumber } from '../utils/emailToStudentProfile';

// Student flow (as requested)
// - Student login default: show only “Continue with Google”
// - Google login: NO mail/password inputs
// - Manual login: mail + password
// - Manual signup: name, rollnumber, password, confirm password
// - Google signup (first time): ask name + rollnumber before completing
// - If user is NEW and tries to login via Google but is not allowed yet: show “Please signup first”

const STUDENT_DOC_PATH = (email) => `students/${String(email).trim().toLowerCase()}`;

const LoginPopup = ({ onClose, onLoginSuccess, onSkipLogin }) => {
  const [step, setStep] = useState('google');
  // google -> continue with google
  // google_first_time -> ask name+rollnumber
  // manual_login -> ask mail+password
  // manual_signup -> ask name+rollnumber+password+confirm

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [name, setName] = useState('');
  const [rollNumber, setRollNumber] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);

  const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());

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

  const prefillFromEmail = (studentEmail) => {
    const derivedRn = emailToStudentRollNumber(studentEmail);
    const derivedName = emailToStudentName(studentEmail);
    setRollNumber((prev) => (prev ? prev : (derivedRn || '')));
    setName((prev) => (prev ? prev : (derivedName || 'Student')));
  };

  const checkStudentSignedUp = async (studentEmail) => {
    const trimmed = String(studentEmail || '').trim().toLowerCase();
    if (!trimmed || !isValidEmail(trimmed)) return false;
    const [collectionName, docId] = STUDENT_DOC_PATH(trimmed).split('/');
    const ref = doc(db, collectionName, docId);
    const snap = await getDoc(ref);
    return snap.exists();
  };



  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);

      const gEmail = result?.user?.email || '';
      const displayName = result?.user?.displayName || '';

      if (!isValidEmail(gEmail)) {
        setError('Google email is missing.');
        return;
      }

      // Default Google login flow: no email/password asked
      // If signed up -> login immediately
      // If not signed up -> ask name+roll for first time, then create student doc
      const signedUp = await checkStudentSignedUp(gEmail);

      // If user is NOT signed up yet, we must collect details first.
      // UX: "Continue with Google" should always take them to the signup details step
      // for first-time users.
      if (!signedUp) {
        setEmail(gEmail);
        prefillFromEmail(gEmail);
        setStep('google_first_time');
        return;
      }

      // Signed up already => login immediately.
      onLoginSuccess?.({
        role: 'student',
        email: gEmail,
        name: (displayName || emailToStudentName(gEmail) || 'Student').trim(),
        rollNumber: (emailToStudentRollNumber(gEmail) || '').trim(),
      });
      onClose?.();
    } catch (err) {
      setError(getFriendlyAuthError(err?.code));
      console.error('Google sign-in failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleManualLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const trimmedEmail = email.trim();
      if (!isValidEmail(trimmedEmail)) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!password.trim()) {
        setError('Please enter your password.');
        return;
      }

      const signedUp = await checkStudentSignedUp(trimmedEmail);
      if (!signedUp) {
        setError('Please signup first');
        return;
      }

      await signInWithEmailAndPassword(auth, trimmedEmail, password);

      onLoginSuccess?.({
        role: 'student',
        email: trimmedEmail,
        name: (name || emailToStudentName(trimmedEmail) || 'Student').trim(),
        rollNumber: (rollNumber || emailToStudentRollNumber(trimmedEmail) || '').trim(),
      });
      onClose?.();
    } catch (err) {
      setError(getFriendlyAuthError(err?.code));
      console.error('Manual login failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleManualSignup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const trimmedEmail = email.trim().toLowerCase();
      if (!isValidEmail(trimmedEmail)) {
        setError('Please enter a valid email address.');
        return;
      }
      if (!name.trim()) {
        setError('Please enter your name.');
        return;
      }
      if (!rollNumber.trim()) {
        setError('Please enter your roll number.');
        return;
      }
      if (!password) {
        setError('Please enter your password.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      const signedUpAlready = await checkStudentSignedUp(trimmedEmail);
      if (signedUpAlready) {
        setError('You are already signed up. Please log in.');
        return;
      }

      await createUserWithEmailAndPassword(auth, trimmedEmail, password);

      // Save student profile doc (used by signed-up check)
      const ref = doc(db, 'students', trimmedEmail);
      await setDoc(ref, {
        name: name.trim(),
        rollNumber: rollNumber.trim(),
        email: trimmedEmail,
        createdAt: new Date().toISOString(),
      });

      onLoginSuccess?.({
        role: 'student',
        email: trimmedEmail,
        name: name.trim(),
        rollNumber: rollNumber.trim(),
      });
      onClose?.();
    } catch (err) {
      setError(getFriendlyAuthError(err?.code));
      console.error('Manual signup failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleFirstTimeSignup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const signedUp = await checkStudentSignedUp(normalizedEmail);
      if (signedUp) {
        // If somehow already signed up, just login using current fields
        onLoginSuccess?.({
          role: 'student',
          email: normalizedEmail,
          name: (name || emailToStudentName(normalizedEmail) || 'Student').trim(),
          rollNumber: (rollNumber || emailToStudentRollNumber(normalizedEmail) || '').trim(),
        });
        onClose?.();
        return;
      }

      if (!name.trim()) {
        setError('Please enter your name.');
        return;
      }
      if (!rollNumber.trim()) {
        setError('Please enter your roll number.');
        return;
      }

      const ref = doc(db, 'students', normalizedEmail);
      await setDoc(ref, {
        name: name.trim(),
        rollNumber: rollNumber.trim(),
        email: normalizedEmail,
        createdAt: new Date().toISOString(),
      });

      onLoginSuccess?.({
        role: 'student',
        email: normalizedEmail,
        name: name.trim(),
        rollNumber: rollNumber.trim(),
      });
      onClose?.();
    } catch (err) {
      setError('Signup failed. Please try again.');
      console.error('Google first-time signup failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const renderGoogleOnly = () => (
    <>
      <div className="popup-buttons-row" style={{ marginTop: 0 }}>
        <button type="button" className="popup-button" onClick={handleGoogleSignIn} disabled={loading}>
          {loading ? 'Signing in...' : 'Continue with Google'}
        </button>
      </div>

      <div className="popup-buttons-row" style={{ marginTop: 10, justifyContent: 'center' }}>
        <button
          type="button"
          className="popup-guest-button"
          style={{ background: 'rgba(255,255,255,0.2)' }}
          onClick={() => setStep('manual_login')}
        >
          Continue with email/password
        </button>
      </div>

      <div className="popup-buttons-row" style={{ marginTop: 8, justifyContent: 'center' }}>
        <button
          type="button"
          className="popup-guest-button"
          style={{ background: 'rgba(255,255,255,0.18)' }}
          onClick={() => setStep('manual_signup')}
        >
          Sign up
        </button>
      </div>


      <button
        type="button"
        className="popup-close-button"
        style={{ marginTop: 10, position: 'static', transform: 'none' }}
        onClick={() => onClose?.()}
      >
        Close
      </button>
    </>
  );

  const showBack = step === 'manual_login' || step === 'manual_signup' || step === 'google_first_time';
  const goBackTarget = 'google';


  return (
    <div className="popup-overlay">
      <div className="popup-container">
        {showBack && (
          <button
            type="button"
            className="popup-back-button"
            onClick={() => {
              setError('');
              setStep(goBackTarget);
            }}
            aria-label="Back"
            title="Back"
          >
            ←
          </button>
        )}

        <button
          type="button"
          className="popup-close-x"
          onClick={() => onClose?.()}
          aria-label="Close"
          title="Close"
        >
          X
        </button>


        <h2 className="popup-title">
          {step === 'google'
            ? 'Student Login'
            : step === 'google_first_time'
              ? 'Complete Google Signup'
              : step === 'manual_login'
                ? 'Student Login'
                : 'Student Sign Up'}
        </h2>

        {step === 'google' && renderGoogleOnly()}


        {(step === 'manual_login' || step === 'manual_signup') && (
          <form
            onSubmit={step === 'manual_login' ? handleManualLogin : handleManualSignup}
            className="popup-form"
          >
            <input
              type="email"
              placeholder="Enter your mail (e.g., 23hr1a3039@mtiet.org)"
              value={email}
              onChange={(e) => {
                const v = e.target.value;
                setEmail(v);
                if (isValidEmail(v)) prefillFromEmail(v.trim().toLowerCase());
              }}
              required
              className="popup-input"
            />

            {step === 'manual_login' && (
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="popup-input"
              />
            )}

            {step === 'manual_signup' && (
              <>
                <input
                  type="text"
                  placeholder="Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="popup-input"
                />

                <input
                  type="text"
                  placeholder="Roll Number"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  required
                  className="popup-input"
                />

                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="popup-input"
                />

                <input
                  type="password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="popup-input"
                />
              </>
            )}

            {error && <div className="error-message">{error}</div>}

            <div className="popup-buttons-row">
              <button type="submit" className="popup-button" disabled={loading}>
                {loading ? 'Please wait...' : step === 'manual_signup' ? 'Sign Up' : 'Log In'}
              </button>
            </div>

            {step === 'manual_login' ? (
              <div className="popup-buttons-row" style={{ justifyContent: 'center', marginTop: 0 }}>
                <button
                  type="button"
                  className="popup-guest-button"
                  style={{ background: 'rgba(255,255,255,0.2)' }}
                  onClick={() => setStep('manual_signup')}
                >
                  New here? Sign Up
                </button>
              </div>
            ) : (
              <div className="popup-buttons-row" style={{ justifyContent: 'center', marginTop: 0 }}>
                <button
                  type="button"
                  className="popup-guest-button"
                  style={{ background: 'rgba(255,255,255,0.2)' }}
                  onClick={() => setStep('manual_login')}
                >
                  Have an account? Log In
                </button>
              </div>
            )}

            <div className="popup-buttons-row" style={{ justifyContent: 'center', marginTop: 10 }}>
              <button
                type="button"
                className="popup-guest-button"
                style={{ background: 'rgba(255,255,255,0.2)' }}
                onClick={() => {
                  onSkipLogin?.();
                  onClose?.();
                }}
              >
                Continue without login
              </button>
            </div>
          </form>
        )}

        {step === 'google_first_time' && (
          <form onSubmit={handleGoogleFirstTimeSignup} className="popup-form">
            {/* Hidden source of truth: normalizedEmail comes from email state.
                When Google sign-in routes to this step, we must store email. */}

            <input type="email" value={email} readOnly className="popup-input" />

            <input
              type="text"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="popup-input"
            />

            <input
              type="text"
              placeholder="Roll Number"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              required
              className="popup-input"
            />

            {error && <div className="error-message">{error}</div>}

            <div className="popup-buttons-row">
              <button type="submit" className="popup-button" disabled={loading}>
                {loading ? 'Creating...' : 'Sign Up & Continue'}
              </button>
            </div>

            <div className="popup-buttons-row" style={{ justifyContent: 'center', marginTop: 10 }}>
              <button
                type="button"
                className="popup-guest-button"
                style={{ background: 'rgba(255,255,255,0.2)' }}
                onClick={() => {
                  setStep('google');
                  setError('');
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {step !== 'google' && (
          <button onClick={onClose} className="popup-close-button" type="button">
            Close
          </button>
        )}
      </div>
    </div>
  );
};

export default LoginPopup;

