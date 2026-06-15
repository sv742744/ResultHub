import React, { useState, useEffect } from 'react';
import './ProfileEditorPopup.css';

const ProfileEditorPopup = ({
  onClose,
  currentName = '',
  currentRollNumber = '',
  currentEmail = '',
  currentPhoto = null,
  roleLabel = 'Profile',
  onProfileUpdate,
}) => {

  const [name, setName] = useState(currentName);
  const [rollNumber, setRollNumber] = useState(currentRollNumber);
  const [email, setEmail] = useState(currentEmail || '');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [preview, setPreview] = useState(currentPhoto);

  const [error, setError] = useState('');

  useEffect(() => {
    setName(currentName);
    setRollNumber(currentRollNumber);
    setEmail(currentEmail || '');
    setPreview(currentPhoto);
    setError('');
  }, [currentName, currentPhoto, currentRollNumber, currentEmail]);


  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setProfilePhoto(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = () => {
    if (!name.trim()) {
      setError('Please enter a name.');
      return;
    }

    if (onProfileUpdate) {
      onProfileUpdate(name, preview, rollNumber);
    }
    onClose();
  };

  const previewInitial = (name || rollNumber || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="profile-popup-overlay">
      <div className="profile-popup-card">
        <h2>{roleLabel}</h2>
        <div className="profile-preview-wrap">
          {preview ? (
            <img src={preview} alt="Profile Preview" className="profile-preview-image" />
          ) : (
            <div className="profile-preview-fallback">{previewInitial}</div>
          )}
        </div>
        <form className="profile-popup-form" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
          <label htmlFor="nameInput">Name</label>

          <input
            id="nameInput"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter your name"
            className="profile-popup-input"
            required
          />
          <label htmlFor="emailInput">Email</label>
          <input
            id="emailInput"
            type="email"
            value={email}
            readOnly
            className="profile-popup-input"
          />

          <label htmlFor="rollInput">Roll Number (optional)</label>
          <input
            id="rollInput"
            type="text"
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            placeholder="Enter roll number"
            className="profile-popup-input"
          />
          <label htmlFor="photoInput">Profile Photo (optional)</label>

          <input
            id="photoInput"
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="profile-popup-input"
          />
          {error && <div className="profile-popup-error">{error}</div>}
          <div className="profile-popup-actions">
            <button type="button" onClick={onClose} className="profile-popup-btn profile-popup-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="profile-popup-btn profile-popup-btn-primary">Save</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfileEditorPopup;
