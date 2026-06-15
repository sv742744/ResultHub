import React, { useState, useEffect } from 'react';
import './NavBar.css';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

import LoginPopup from './LoginPopup';
import AdminLoginPopup from './AdminLoginPopup';
import ProfileEditorPopup from './ProfileEditorPopup';

const NavBar = ({ user, isAdminLoggedIn, isStudentLoggedIn, onLogout, onNavigate, onSemesterSelect, onLoginSuccess, onSkipLogin, onShowLoginOnLoad, notifications = [] }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showLoginPopup, setShowLoginPopup] = useState(false);
  const [loginPopupMode, setLoginPopupMode] = useState('student'); // 'student' | 'admin'
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);


  const [adminProfile, setAdminProfile] = useState({
    name: 'Admin',
    rollNumber: 'ADMIN',
    photo: '',
  });
  const [studentProfile, setStudentProfile] = useState({
    name: 'Student',
    rollNumber: '',
    email: '',
    photo: '',
  });

  // Load student details from Firestore into the profile popup UI.
  useEffect(() => {
    const loadStudent = async () => {
      if (!user || isAdminLoggedIn) return;

      const studentEmail = user?.email;
      if (!studentEmail) return;

      try {
        const emailKey = String(studentEmail).trim().toLowerCase();
        const ref = doc(db, 'students', emailKey);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          // If no doc, keep defaults.
          return;
        }

        const data = snap.data() || {};
        setStudentProfile((prev) => ({
          ...prev,
          name: data.name || prev.name || 'Student',
          rollNumber: data.rollNumber || prev.rollNumber || '',
          email: data.email || emailKey,
          photo: data.photo || prev.photo || '',
        }));
      } catch (e) {
        console.error('Failed to load student profile:', e);
      }
    };

    loadStudent();
  }, [user, isAdminLoggedIn]);


  const activeProfile = isAdminLoggedIn ? adminProfile : studentProfile;
  const avatarSource = activeProfile.photo;
  const avatarLetterSource = (activeProfile.name || activeProfile.rollNumber || (isAdminLoggedIn ? 'A' : 'S')).trim();
  const avatarLetter = avatarLetterSource.charAt(0).toUpperCase();

  const toggleDropdown = () => {
    setDropdownOpen(!dropdownOpen);
  };

  const openStudentLoginPopup = () => {
    setLoginPopupMode('student');
    setShowLoginPopup(true);
  };

  const openAdminLoginPopup = () => {
    setLoginPopupMode('admin');
    setShowLoginPopup(true);
  };

  // Auto-open student login prompt once when student opens app.
  React.useEffect(() => {
    if (typeof onShowLoginOnLoad === 'boolean') {
      if (onShowLoginOnLoad) {
        setLoginPopupMode('student');
      }
      setShowLoginPopup(onShowLoginOnLoad);
    }
  }, [onShowLoginOnLoad]);



  const closeLoginPopup = () => {
    setShowLoginPopup(false);
  };

  const handleLoginSuccess = (payload) => {
    setShowLoginPopup(false);
    if (onLoginSuccess) {
      onLoginSuccess(payload);
    }
  };

  // Keep backward compatible default callback signature
  // (some flows call onLoginSuccess with no payload)
  const handleLoginSuccessVoid = () => handleLoginSuccess(undefined);




  const openProfileEditor = () => {
    setShowProfileEditor(true);
  };

  const closeProfileEditor = () => {
    setShowProfileEditor(false);
  };

  const handleProfileUpdate = (name, photo, rollNumber) => {
    const payload = {
      name: name?.trim() || (isAdminLoggedIn ? 'Admin' : 'Student'),
      photo: photo || '',
      rollNumber: rollNumber?.trim() || '',
    };

    if (isAdminLoggedIn) {
      setAdminProfile(payload);
    } else {
      setStudentProfile(payload);
    }
  };

  return (
    <nav className="navbar">
        <div className="navbar-left">
        <div className="navbar-logo" style={{ cursor: 'pointer' }} onClick={() => onNavigate('home')}>
          My Results
        </div>
      </div>
      <ul className="navbar-menu">
        <li className="navbar-item">
          <span role="img" aria-label="fire" className="icon">🔥</span> Latest
        </li>
        <li className="navbar-item" onClick={() => onNavigate('results')} style={{ cursor: 'pointer' }}>
          <span role="img" aria-label="chart" className="icon">📊</span> Results
        </li>
        <li className="navbar-item dropdown" onClick={toggleDropdown}>
          sems <span className="dropdown-arrow">{dropdownOpen ? '▲' : '▼'}</span>
          {dropdownOpen && (
            <ul className="dropdown-menu">
              {['1-1', '1-2', '2-1', '2-2', '3-1', '3-2', '4-1', '4-2'].map((sem) => (
                <li
                  key={sem}
                  className="dropdown-item"
                  onClick={() => {
                    toggleDropdown();
                    if (typeof onSemesterSelect === 'function') {
                      onSemesterSelect(sem);
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {sem} semester
                </li>
              ))}
            </ul>
          )}
        </li>
      {!isAdminLoggedIn && (
        <>
          <li className="navbar-item admin-button" onClick={openAdminLoginPopup}>
            Admin
          </li>

          <li
            className="navbar-item staff-button"
            onClick={() => onNavigate('staff')}
            style={{ cursor: 'pointer' }}
          >
            Staff
          </li>

          {!user ? (
            <li
              className="navbar-item student-login-button"
              onClick={openStudentLoginPopup}
              style={{ display: 'flex' }}
            >
              Student Login
            </li>
          ) : (
            <li className="navbar-item logout-button" onClick={onLogout}>
              Student Logout
            </li>
          )}

        </>
      )}

      {isAdminLoggedIn && (
        <li className="navbar-item logout-button" onClick={onLogout}>
          Logout
        </li>
      )}


      </ul>
      <div className="navbar-right">
        <div
          className="navbar-item notifications"
          onMouseEnter={() => setNotificationsOpen(true)}
          onMouseLeave={() => setNotificationsOpen(false)}
          onClick={() => setNotificationsOpen((prev) => !prev)}
        >
          <span role="img" aria-label="bell" className="icon">🔔</span> Notifications
          {notifications.length > 0 && <span className="notifications-badge">{notifications.length}</span>}
          {notificationsOpen && (
            <div className="notifications-dropdown">
              <div className="notifications-dropdown-title">Latest Notifications</div>
              {notifications.length === 0 ? (
                <p className="notifications-empty">No notifications available.</p>
              ) : (
                <ul className="notifications-list">
                  {notifications.map((item) => (
                    <li key={item.id} className="notifications-list-item">
                      <div className="notifications-item-title">{item.title}</div>
                      <div className="notifications-item-message">{item.message}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <div className="navbar-item profile-pill" onClick={openProfileEditor} style={{ cursor: 'pointer' }}>
          {avatarSource ? (
            <img
              src={avatarSource}
              alt="User Avatar"
              className="avatar-img"
            />
          ) : (
            <div className="avatar-fallback">{avatarLetter}</div>
          )}
          <div className="profile-meta">
            <span className="profile-name">{activeProfile.name}</span>
            <span className="profile-role">{isAdminLoggedIn ? 'Admin' : 'Student'}</span>
          </div>
        </div>
      </div>
      {showLoginPopup && loginPopupMode === 'student' && (
        <LoginPopup
          onClose={() => {
            closeLoginPopup();
            if (onSkipLogin) onSkipLogin();
          }}
          onLoginSuccess={handleLoginSuccess}
          onSkipLogin={onSkipLogin}
        />
      )}
      {showLoginPopup && loginPopupMode === 'admin' && (
        <AdminLoginPopup
          onClose={closeLoginPopup}
          onLoginSuccess={(payload) => {
            setShowLoginPopup(false);
            if (onLoginSuccess) onLoginSuccess(payload);
          }}
        />
      )}


      {showProfileEditor && (
        <ProfileEditorPopup
          onClose={closeProfileEditor}
          currentName={activeProfile.name}
          currentRollNumber={activeProfile.rollNumber}
          currentEmail={activeProfile.email || user?.email || ''}
          currentPhoto={activeProfile.photo}
          roleLabel={isAdminLoggedIn ? 'Admin Profile' : 'Student Profile'}
          onProfileUpdate={handleProfileUpdate}
        />
      )}
    </nav>
  );
};

export default NavBar;
