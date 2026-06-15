

import React, { useState, useEffect, useMemo, useRef } from 'react';

import './App.css';
import NavBar from './components/NavBar';
import Carousel from './components/Carousel';
import Table from './components/Table';
import StaffPage from './components/StaffPage';
import { auth, db } from './firebase';

import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  collection,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
} from 'firebase/firestore';



function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStudent, setIsStudent] = useState(false);
  const [currentView, setCurrentView] = useState('home'); // 'home', 'results', 'staff', 'admin'
  const [showStudentLoginOnLoad, setShowStudentLoginOnLoad] = useState(true);
  const [adminSection, setAdminSection] = useState('studentsList');
  const [toastMessage, setToastMessage] = useState('');
  const slidesIndexToIdRef = useRef(new Map());




  // Removed initial setting of currentView to 'results' to avoid override of admin redirect
  // React.useEffect(() => {
  //   setCurrentView('results');
  // }, []);

  // State for carousel slides (array of image URLs)
  const [slides, setSlides] = useState([]);

  const [students, setStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(true);
  const [studentsError, setStudentsError] = useState('');
  const [studentsSearch, setStudentsSearch] = useState('');
  const [studentsSortField, setStudentsSortField] = useState('roll');
  const [studentsSortOrder, setStudentsSortOrder] = useState('asc');
  const [notifications, setNotifications] = useState([
    { id: 'n1', title: 'Exam Schedule', message: 'Mid exams start next Monday.' },
    { id: 'n2', title: 'Fee Reminder', message: 'Please clear pending fees before 25th.' },
  ]);
  const [notificationModalOpen, setNotificationModalOpen] = useState(false);
  const [notificationModalMode, setNotificationModalMode] = useState('add');
  const [notificationEditingId, setNotificationEditingId] = useState(null);
  const [notificationTitleInput, setNotificationTitleInput] = useState('');
  const [notificationMessageInput, setNotificationMessageInput] = useState('');
  const [resultsLinks, setResultsLinks] = useState([
    {
      id: 'r1',
      regulation: 'R23',
      yearSemester: '3-2',
      examMonth: 'April 2026',
      link: 'https://example.com/results/r23-3-2-apr-2026',
    },
  ]);
  const [resultModalOpen, setResultModalOpen] = useState(false);
  const [resultModalMode, setResultModalMode] = useState('add');
  const [resultEditingId, setResultEditingId] = useState(null);
  const [resultRegulationInput, setResultRegulationInput] = useState('');
  const [resultYearSemesterInput, setResultYearSemesterInput] = useState('');
  const [resultExamMonthInput, setResultExamMonthInput] = useState('');
  const [resultLinkInput, setResultLinkInput] = useState('');

  // New state for selected semester
  const [selectedSemester, setSelectedSemester] = useState(null);
  const [adminAddStudentSemester, setAdminAddStudentSemester] = useState(null);

  // Handler for semester change
  const handleSemesterChange = (semester) => {
    setSelectedSemester(semester);
  };

  const parseNumericValue = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const calculateCgpaFromSemesters = (semesters) => {
    if (!semesters || typeof semesters !== 'object') return null;

    const gradePointsMap = { s: 10, a: 9, b: 8, c: 7, d: 6, e: 5, f: 0 };
    let totalCredits = 0;
    let totalGradePoints = 0;

    Object.values(semesters).forEach((subjects) => {
      if (!subjects || typeof subjects !== 'object') return;
      Object.values(subjects).forEach((subject) => {
        if (!subject || typeof subject !== 'object') return;
        const grade = String(subject.grade || '').toLowerCase();
        const credits = Number(subject.credits) || 0;
        if (!credits) return;
        totalCredits += credits;
        totalGradePoints += (gradePointsMap[grade] || 0) * credits;
      });
    });

    if (!totalCredits) return null;
    return totalGradePoints / totalCredits;
  };

  const getFirstNumber = (...values) => {
    for (const value of values) {
      const parsed = parseNumericValue(value);
      if (parsed !== null) return parsed;
    }
    return null;
  };

  useEffect(() => {
    const mapStudent = (docSnap) => {
      const data = docSnap.data() || {};
      const profile = data.profile || {};
      const semesters = data.semesters || {};
      const semestersCount = Object.keys(semesters).length;

      const cgpa = getFirstNumber(
        data.cgpa,
        data.CGPA,
        data.results?.cgpa,
        data.academic?.cgpa
      ) ?? calculateCgpaFromSemesters(semesters);

      const percentage = getFirstNumber(
        data.percentage,
        data.Percentage,
        data.results?.percentage,
        data.academic?.percentage
      ) ?? (cgpa !== null ? (cgpa * 10) - 0.5 : null);

      const currentYear = getFirstNumber(
        data.currentYear,
        data.year,
        profile.currentYear,
        data.academicYear
      ) ?? (semestersCount > 0 ? Math.ceil(semestersCount / 2) : null);

      return {
        id: docSnap.id,
        name: data.name || data.studentName || profile.name || data.student?.name || docSnap.id,
        rollNumber: data.rollNumber || data.rollNo || data.regNo || profile.rollNumber || docSnap.id,
        department: data.department || data.branch || profile.department || 'N/A',
        currentYear,
        cgpa,
        percentage,
      };
    };

    setStudentsLoading(true);
    setStudentsError('');
    const studentsRef = collection(db, 'students');
    const unsubscribe = onSnapshot(
      studentsRef,
      (snapshot) => {
        const mappedStudents = snapshot.docs.map(mapStudent);
        setStudents(mappedStudents);
        setStudentsLoading(false);
      },
      async (error) => {
        console.error('Realtime students fetch failed:', error);
        try {
          const fallbackSnapshot = await getDocs(studentsRef);
          const mappedStudents = fallbackSnapshot.docs.map(mapStudent);
          setStudents(mappedStudents);
          setStudentsError('');
        } catch (fallbackError) {
          console.error('Fallback students fetch failed:', fallbackError);
          setStudentsError('Unable to load students from Firebase. Check Firestore rules/data path.');
        } finally {
          setStudentsLoading(false);
        }
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      console.log('Auth state changed:', currentUser);
      setUser(currentUser);

      if (!currentUser) {
        setIsAdmin(false);
        setIsStudent(false);
        setCurrentView('home');
        setToastMessage('');
        // Show student login prompt once on app open for unauthenticated users.
        setShowStudentLoginOnLoad(true);
        return;
      }

      // Default: logged-in users are students.
      setIsAdmin(false);
      setIsStudent(true);
      setCurrentView('home');
      setShowStudentLoginOnLoad(false);

      // Admin should be granted only when Firestore user role is admin.
      // Expected document: users/{uid} with field: role: "admin" 
      try {
        const { doc, getDoc } = await import('firebase/firestore');
        const userDoc = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userDoc);
        const role = userSnap.exists() ? userSnap.data()?.role : null;
        if (role === 'admin') {
          setIsAdmin(true);
          setIsStudent(false);
          setCurrentView('admin');
          setAdminSection('studentsList');
        }
      } catch (e) {
        console.error('Failed to load user role for admin check:', e);
      }

    });

    return () => unsubscribe();
  }, []);


  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setIsAdmin(false);
      setIsStudent(false);
      setCurrentView('results');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  // Keep welcome toast visible until logout.
  // (Previously auto-cleared after 2.5s)
  useEffect(() => {
    // no-op
  }, []);


  const clearAuthUIStateForRoleSwitch = () => {
    setIsAdmin(false);
    setIsStudent(false);
    setToastMessage('');
  };

  const handleLoginSuccess = (payload) => {
    // payload: { role: 'student'|'admin', name, rollNumber, email }
    if (payload?.role === 'student') {
      // If admin was already logged in, clear UI state so admin toast/message doesn't clash.
      clearAuthUIStateForRoleSwitch();

      setIsAdmin(false);
      setIsStudent(true);
      const studentName = payload?.name?.trim() || 'Student';
      setToastMessage(`Welcome ${studentName}!`);
      setCurrentView('home');
      return;
    }

    // Admin login
    clearAuthUIStateForRoleSwitch();
    setIsAdmin(true);
    setIsStudent(false);
    setCurrentView('admin');
    setAdminSection('studentsList');
  };

  const handleNavigate = (view) => {
    // Keep admin users locked to admin view until logout.
    if (isAdmin) {
      setCurrentView('admin');
      return;
    }
    setCurrentView(view);
  };

  const readFileAsDataURL = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });

  const slidesCollectionRef = collection(db, 'slides');


  useEffect(() => {
    const q = query(slidesCollectionRef, orderBy('order', 'asc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const mapped = snapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

        const urls = mapped.map((x) => x.url).filter(Boolean);
        setSlides(urls);

        // Build index -> docId for edit/delete.
        // Index is based on the filtered/ordered list.
        const newMap = new Map();
        let visibleIndex = 0;
        mapped.forEach((x) => {
          if (x.url) {
            newMap.set(visibleIndex, x.id);
            visibleIndex += 1;
          }
        });
        slidesIndexToIdRef.current = newMap;
      },
      (error) => {
        console.error('Realtime slides fetch failed:', error);
      }
    );

    return () => unsubscribe();
  }, []);


  const fileToDataURL = (file) => {
    if (!file) return Promise.resolve(null);

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };


  const handleAddSlide = async () => {
    console.log('Admin add slide clicked. isAdmin:', isAdmin, 'slides length:', slides.length);
    alert('Add Slide clicked');

    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      
      const chooseFile = () =>

        new Promise((resolve) => {
          input.onchange = () => resolve(input.files?.[0] || null);
          input.click();
        });

      const file = await chooseFile();
      if (!file) return;

      // Read file as base64 data URL (no Firebase Storage)
      const dataUrl = await fileToDataURL(file);
      if (!dataUrl) {
        alert('Failed to read image. Try another file.');
        return;
      }

      // Determine next order number based on current slides length
      const nextOrder = slides.length;

      await addDoc(slidesCollectionRef, {
        url: dataUrl,
        order: nextOrder,
      });

    } catch (e) {
      console.error('Add slide failed:', e);
      alert('Failed to add slide. Check console for details.');
    }
  };





  const handleEditSlide = async (index) => {
    try {
      const docId = slidesIndexToIdRef.current.get(index);
      if (!docId) return;

      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';

      const chooseFile = () =>

        new Promise((resolve) => {
          input.onchange = () => resolve(input.files?.[0] || null);
          input.click();
        });

      const file = await chooseFile();
      if (!file) return;

      const dataUrl = await fileToDataURL(file);
      if (!dataUrl) {
        alert('Failed to read image. Try another file.');
        return;
      }

      const slideDocRef = doc(db, 'slides', docId);
      await updateDoc(slideDocRef, { url: dataUrl });

    } catch (e) {
      console.error('Edit slide failed:', e);
      alert('Failed to edit slide. Check console for details.');
    }
  };


  const handleDeleteSlide = async (index) => {
    try {
      const docId = slidesIndexToIdRef.current.get(index);
      if (!docId) return;

      const ok = window.confirm('Delete this slide?');
      if (!ok) return;

      const slideDocRef = doc(db, 'slides', docId);
      await deleteDoc(slideDocRef);
    } catch (e) {
      console.error('Delete slide failed:', e);
      alert('Failed to delete slide. Check console for details.');
    }
  };



  // Debug removed



  const handleAddStudent = () => {
    const name = window.prompt('Student name');
    if (!name?.trim()) return;
    const rollNumber = window.prompt('Roll number') || 'N/A';
    const department = window.prompt('Department') || 'N/A';

    setStudents((prev) => [
      ...prev,
      { id: `s-${Date.now()}`, name: name.trim(), rollNumber: rollNumber.trim(), department: department.trim() },
    ]);
  };

  const handleEditStudent = (id) => {
    const selectedStudent = students.find((student) => student.id === id);
    if (!selectedStudent) return;
    const name = window.prompt('Edit student name', selectedStudent.name);
    if (!name?.trim()) return;
    const rollNumber = window.prompt('Edit roll number', selectedStudent.rollNumber) || selectedStudent.rollNumber;
    const department = window.prompt('Edit department', selectedStudent.department) || selectedStudent.department;

    setStudents((prev) =>
      prev.map((student) =>
        student.id === id
          ? { ...student, name: name.trim(), rollNumber: rollNumber.trim(), department: department.trim() }
          : student
      )
    );
  };

  const handleDeleteStudent = (id) => {
    setStudents((prev) => prev.filter((student) => student.id !== id));
  };

  const openAddNotificationModal = () => {
    setNotificationModalMode('add');
    setNotificationEditingId(null);
    setNotificationTitleInput('');
    setNotificationMessageInput('');
    setNotificationModalOpen(true);
  };

  const openEditNotificationModal = (id) => {
    const selectedNotification = notifications.find((item) => item.id === id);
    if (!selectedNotification) return;
    setNotificationModalMode('edit');
    setNotificationEditingId(id);
    setNotificationTitleInput(selectedNotification.title);
    setNotificationMessageInput(selectedNotification.message);
    setNotificationModalOpen(true);
  };

  const closeNotificationModal = () => {
    setNotificationModalOpen(false);
    setNotificationEditingId(null);
    setNotificationTitleInput('');
    setNotificationMessageInput('');
  };

  const handleNotificationModalSubmit = (event) => {
    event.preventDefault();
    const title = notificationTitleInput.trim();
    const message = notificationMessageInput.trim();
    if (!title || !message) return;

    if (notificationModalMode === 'edit' && notificationEditingId) {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notificationEditingId ? { ...item, title, message } : item))
      );
    } else {
      setNotifications((prev) => [...prev, { id: `n-${Date.now()}`, title, message }]);
    }

    closeNotificationModal();
  };

  const handleDeleteNotification = (id) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  };

  const openAddResultModal = () => {
    setResultModalMode('add');
    setResultEditingId(null);
    setResultRegulationInput('');
    setResultYearSemesterInput('');
    setResultExamMonthInput('');
    setResultLinkInput('');
    setResultModalOpen(true);
  };

  const openEditResultModal = (id) => {
    const selectedResult = resultsLinks.find((item) => item.id === id);
    if (!selectedResult) return;
    setResultModalMode('edit');
    setResultEditingId(id);
    setResultRegulationInput(selectedResult.regulation);
    setResultYearSemesterInput(selectedResult.yearSemester);
    setResultExamMonthInput(selectedResult.examMonth);
    setResultLinkInput(selectedResult.link);
    setResultModalOpen(true);
  };

  const closeResultModal = () => {
    setResultModalOpen(false);
    setResultEditingId(null);
    setResultRegulationInput('');
    setResultYearSemesterInput('');
    setResultExamMonthInput('');
    setResultLinkInput('');
  };

  const handleResultModalSubmit = (event) => {
    event.preventDefault();
    const regulation = resultRegulationInput.trim();
    const yearSemester = resultYearSemesterInput.trim();
    const examMonth = resultExamMonthInput.trim();
    const link = resultLinkInput.trim();
    if (!regulation || !yearSemester || !examMonth || !link) return;

    if (resultModalMode === 'edit' && resultEditingId) {
      setResultsLinks((prev) =>
        prev.map((item) =>
          item.id === resultEditingId ? { ...item, regulation, yearSemester, examMonth, link } : item
        )
      );
    } else {
      setResultsLinks((prev) => [
        ...prev,
        { id: `r-${Date.now()}`, regulation, yearSemester, examMonth, link },
      ]);
    }

    closeResultModal();
  };

  const handleDeleteResult = (id) => {
    setResultsLinks((prev) => prev.filter((item) => item.id !== id));
  };

  const filteredSortedStudents = useMemo(() => {
    const searchValue = studentsSearch.trim().toLowerCase();
    const filtered = students.filter((student) => {
      if (!searchValue) return true;
      const name = String(student.name || '').toLowerCase();
      const roll = String(student.rollNumber || '').toLowerCase();
      return name.includes(searchValue) || roll.includes(searchValue);
    });

    const getNumeric = (value) => {
      const number = Number(value);
      return Number.isFinite(number) ? number : null;
    };

    const sorted = [...filtered].sort((a, b) => {
      if (studentsSortField === 'roll') {
        const cmp = String(a.rollNumber || '').localeCompare(String(b.rollNumber || ''), undefined, {
          numeric: true,
          sensitivity: 'base',
        });
        return studentsSortOrder === 'asc' ? cmp : -cmp;
      }

      if (studentsSortField === 'cgpa') {
        const aValue = getNumeric(a.cgpa);
        const bValue = getNumeric(b.cgpa);
        if (aValue === null && bValue === null) return 0;
        if (aValue === null) return 1;
        if (bValue === null) return -1;
        return studentsSortOrder === 'asc' ? aValue - bValue : bValue - aValue;
      }

      const aValue = getNumeric(a.percentage);
      const bValue = getNumeric(b.percentage);
      if (aValue === null && bValue === null) return 0;
      if (aValue === null) return 1;
      if (bValue === null) return -1;
      return studentsSortOrder === 'asc' ? aValue - bValue : bValue - aValue;
    });

    return sorted;
  }, [students, studentsSearch, studentsSortField, studentsSortOrder]);

  const renderAdminContent = () => {
    if (adminSection === 'studentsList') {
      return (
        <div className="admin-content-panel">
          <div className="admin-content-header">
            <h2 className="admin-content-title">All Students</h2>
          </div>
          <div className="admin-table-controls">
            <input
              type="text"
              className="admin-search-input"
              placeholder="Search by name or roll number"
              value={studentsSearch}
              onChange={(event) => setStudentsSearch(event.target.value)}
            />
            <select
              className="admin-sort-select"
              value={studentsSortField}
              onChange={(event) => setStudentsSortField(event.target.value)}
            >
              <option value="roll">Sort by Roll Number</option>
              <option value="cgpa">Sort by CGPA</option>
              <option value="percentage">Sort by Percentage</option>
            </select>
            <select
              className="admin-sort-select"
              value={studentsSortOrder}
              onChange={(event) => setStudentsSortOrder(event.target.value)}
            >
              <option value="asc">Low to High</option>
              <option value="desc">High to Low</option>
            </select>
          </div>
          {studentsLoading ? (
            <p className="admin-empty-state">Loading students from Firebase...</p>
          ) : studentsError ? (
            <p className="admin-empty-state">{studentsError}</p>
          ) : filteredSortedStudents.length === 0 ? (
            <p className="admin-empty-state">No students found.</p>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-students-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Roll Number</th>
                    <th>Current Year</th>
                    <th>CGPA</th>
                    <th>Percentage</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSortedStudents.map((student) => (
                    <tr key={student.id}>
                      <td>{student.name}</td>
                      <td>{student.rollNumber}</td>
                      <td>{student.currentYear ?? 'N/A'}</td>
                      <td>{student.cgpa !== null && student.cgpa !== undefined ? student.cgpa.toFixed(2) : 'N/A'}</td>
                      <td>{student.percentage !== null && student.percentage !== undefined ? `${student.percentage.toFixed(2)}%` : 'N/A'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    if (adminSection === 'slides') {
      return (
        <div className="admin-content-panel">
          <div className="admin-content-header">
            <h2 className="admin-content-title">Slides</h2>
            <button className="admin-action-btn" onClick={handleAddSlide}>
              Add Slide
            </button>
          </div>
          {slides.length === 0 ? (
            <p className="admin-empty-state">No slides added yet.</p>
          ) : (
            <div className="admin-card-list">
              {slides.map((slide, index) => (
                <div key={`${slide}-${index}`} className="admin-card">
                  <img src={slide} alt={`Slide ${index + 1}`} className="admin-slide-preview" />
                  <div className="admin-card-actions">

                    <button className="admin-mini-btn" onClick={() => handleEditSlide(index)}>
                      Edit
                    </button>
                    <button className="admin-mini-btn admin-mini-btn-danger" onClick={() => handleDeleteSlide(index)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (adminSection === 'studentsManage') {
      return (
        <div className="admin-content-panel">
          <div className="admin-content-header">
            <h2 className="admin-content-title">Add Student</h2>
          </div>
          <p className="admin-empty-state">
            This table is separate from the home table and works independently.
          </p>
          <Table
            selectedSemester={adminAddStudentSemester}
            onSemesterChange={setAdminAddStudentSemester}
            isAdmin={true}
          />
        </div>
      );
    }

    if (adminSection === 'resultsManage') {
      return (
        <div className="admin-content-panel">
          <div className="admin-content-header">
            <h2 className="admin-content-title">Add / Manage Results Links</h2>
            <button className="admin-action-btn" onClick={openAddResultModal}>
              Add Results
            </button>
          </div>
          {resultsLinks.length === 0 ? (
            <p className="admin-empty-state">No results links added yet.</p>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-students-table">
                <thead>
                  <tr>
                    <th>Regulation</th>
                    <th>Year & Semester</th>
                    <th>Exam Month</th>
                    <th>Link</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {resultsLinks.map((item) => (
                    <tr key={item.id}>
                      <td>{item.regulation}</td>
                      <td>{item.yearSemester}</td>
                      <td>{item.examMonth}</td>
                      <td>
                        <a href={item.link} target="_blank" rel="noreferrer" className="results-link-anchor">
                          Open Link
                        </a>
                      </td>
                      <td>
                        <div className="admin-card-actions">
                          <button className="admin-mini-btn" onClick={() => openEditResultModal(item.id)}>
                            Edit
                          </button>
                          <button className="admin-mini-btn admin-mini-btn-danger" onClick={() => handleDeleteResult(item.id)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="admin-content-panel">
        <div className="admin-content-header">
          <h2 className="admin-content-title">Add / Manage Notifications</h2>
          <button className="admin-action-btn" onClick={openAddNotificationModal}>
            Add Notification
          </button>
        </div>
        {notifications.length === 0 ? (
          <p className="admin-empty-state">No notifications added.</p>
        ) : (
          <div className="admin-card-list">
            {notifications.map((item) => (
              <div key={item.id} className="admin-card">
                <h3>{item.title}</h3>
                <p>{item.message}</p>
                <div className="admin-card-actions">
                  <button className="admin-mini-btn" onClick={() => openEditNotificationModal(item.id)}>
                    Edit
                  </button>
                  <button className="admin-mini-btn admin-mini-btn-danger" onClick={() => handleDeleteNotification(item.id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="App">
      <div className="sticky-wrapper">
        <NavBar
          user={user}
          isAdminLoggedIn={isAdmin}
          isStudentLoggedIn={isStudent}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
          notifications={notifications}
          onLoginSuccess={handleLoginSuccess} // Pass login success handler to NavBar
          onSkipLogin={() => {
            setShowStudentLoginOnLoad(false);
            setIsStudent(false);
            setIsAdmin(false);
            setCurrentView('home');
          }}
          onShowLoginOnLoad={showStudentLoginOnLoad && !isAdmin && !isStudent}
        />
      </div>
      {isAdmin && (
        <div className="admin-page-indicator" style={{ 
          fontSize: '20px', 
          fontWeight: 'bold', 
          color: '#007bff', 
          textAlign: 'center', 
          margin: '10px 0',
          padding: '10px',
          backgroundColor: '#f0f8ff',
          borderRadius: '5px'
        }}>
          You're in admin page
        </div>
      )}
      {toastMessage && (
        <div
          className="student-welcome-banner"
          style={{
            fontSize: '18px',
            fontWeight: 'bold',
            color: '#ffffff',
            textAlign: 'center',
            margin: '10px 20px',
            padding: '12px 16px',
            backgroundColor: '#17a2b8',
            borderRadius: '10px',
            boxShadow: '0 6px 20px rgba(0,0,0,0.15)',
          }}
        >
          {toastMessage}
        </div>
      )}

      {isAdmin ? (
        <div className="admin-layout">

          <aside className="admin-sidebar">
            <div className="admin-sidebar-title">Admin Menu</div>
            <button
              className={`admin-sidebar-row ${adminSection === 'studentsList' ? 'active' : ''}`}
              onClick={() => setAdminSection('studentsList')}
            >
              List of students
            </button>
            <button
              className={`admin-sidebar-row ${adminSection === 'slides' ? 'active' : ''}`}
              onClick={() => setAdminSection('slides')}
            >
              Add Slide
            </button>
            <button
              className={`admin-sidebar-row ${adminSection === 'studentsManage' ? 'active' : ''}`}
              onClick={() => setAdminSection('studentsManage')}
            >
              Add Student
            </button>
            <button
              className={`admin-sidebar-row ${adminSection === 'resultsManage' ? 'active' : ''}`}
              onClick={() => setAdminSection('resultsManage')}
            >
              Add Results
            </button>
            <button
              className={`admin-sidebar-row ${adminSection === 'notifications' ? 'active' : ''}`}
              onClick={() => setAdminSection('notifications')}
            >
              Add Notification
            </button>
          </aside>

          <section className="admin-main">
            {renderAdminContent()}
          </section>
        </div>
      ) : currentView === 'staff' ? (
        <StaffPage user={user} />
      ) : currentView === 'results' ? (
        <div className="results-page">
          <div className="results-page-card">
            <h2 className="results-page-title">Official Results Portal Links</h2>
            {resultsLinks.length === 0 ? (
              <p className="admin-empty-state">No results links published yet.</p>
            ) : (
              <ul className="results-page-list">
                {resultsLinks.map((item) => (
                  <li key={item.id}>
                    <a href={item.link} target="_blank" rel="noreferrer" className="results-page-anchor">
                      {`${item.regulation} ${item.yearSemester} ${item.examMonth}`}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : (
        <>
          <Carousel slides={slides} />
          <Table selectedSemester={selectedSemester} onSemesterChange={handleSemesterChange} isAdmin={isAdmin} />
        </>
      )}

      {notificationModalOpen && (
        <div className="notification-modal-overlay" onClick={closeNotificationModal}>
          <div className="notification-modal-card" onClick={(event) => event.stopPropagation()}>
            <h3 className="notification-modal-title">
              {notificationModalMode === 'edit' ? 'Edit Notification' : 'Add Notification'}
            </h3>
            <form onSubmit={handleNotificationModalSubmit} className="notification-modal-form">
              <label htmlFor="notification-title-input">Title</label>
              <input
                id="notification-title-input"
                type="text"
                value={notificationTitleInput}
                onChange={(event) => setNotificationTitleInput(event.target.value)}
                placeholder="Enter notification title"
                required
              />

              <label htmlFor="notification-message-input">Message</label>
              <textarea
                id="notification-message-input"
                value={notificationMessageInput}
                onChange={(event) => setNotificationMessageInput(event.target.value)}
                placeholder="Enter notification message"
                rows={4}
                required
              />

              <div className="notification-modal-actions">
                <button type="button" className="admin-mini-btn" onClick={closeNotificationModal}>
                  Cancel
                </button>
                <button type="submit" className="admin-action-btn">
                  {notificationModalMode === 'edit' ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resultModalOpen && (
        <div className="notification-modal-overlay" onClick={closeResultModal}>
          <div className="notification-modal-card" onClick={(event) => event.stopPropagation()}>
            <h3 className="notification-modal-title">
              {resultModalMode === 'edit' ? 'Edit Result Link' : 'Add Result Link'}
            </h3>
            <form onSubmit={handleResultModalSubmit} className="notification-modal-form">
              <label htmlFor="result-regulation-input">Regulation</label>
              <input
                id="result-regulation-input"
                type="text"
                value={resultRegulationInput}
                onChange={(event) => setResultRegulationInput(event.target.value)}
                placeholder="e.g., R23"
                required
              />
              <label htmlFor="result-year-semester-input">Year & Semester</label>
              <input
                id="result-year-semester-input"
                type="text"
                value={resultYearSemesterInput}
                onChange={(event) => setResultYearSemesterInput(event.target.value)}
                placeholder="e.g., 3-2"
                required
              />
              <label htmlFor="result-exam-month-input">Exam Month</label>
              <input
                id="result-exam-month-input"
                type="text"
                value={resultExamMonthInput}
                onChange={(event) => setResultExamMonthInput(event.target.value)}
                placeholder="e.g., April 2026"
                required
              />
              <label htmlFor="result-link-input">Official Link</label>
              <input
                id="result-link-input"
                type="url"
                value={resultLinkInput}
                onChange={(event) => setResultLinkInput(event.target.value)}
                placeholder="https://..."
                required
              />
              <div className="notification-modal-actions">
                <button type="button" className="admin-mini-btn" onClick={closeResultModal}>
                  Cancel
                </button>
                <button type="submit" className="admin-action-btn">
                  {resultModalMode === 'edit' ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
