import React, { useState, useEffect, useRef } from 'react';
import './Table.css';
import { db } from '../firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';

const INITIAL_SUBJECT_ROWS = 8;
const MAX_SUBJECT_ROWS = 10;

const Table = ({ selectedSemester, onSemesterChange, isAdmin }) => {
  const [rollNumber, setRollNumber] = useState('');
  const [message, setMessage] = useState('');
  const [grades, setGrades] = useState(Array.from({ length: INITIAL_SUBJECT_ROWS }, () => ({ subject: '', grade: '', credits: '' })));
  const [editRows, setEditRows] = useState(Array(INITIAL_SUBJECT_ROWS).fill(true)); // true means editable
  const [semesterDetails, setSemesterDetails] = useState({}); // Store details for all semesters
  const [iterationCount, setIterationCount] = useState(''); // New state for iteration count input
  const [applyToAllGrade, setApplyToAllGrade] = useState('');
  const [applyToAllCredits, setApplyToAllCredits] = useState('');
  const isLoadingTableDataRef = useRef(false);

  const handleInputChange = (index, field, value) => {
    if (!isAdmin) return; // Prevent changes if not admin
    const newGrades = [...grades];
    newGrades[index] = { ...newGrades[index], [field]: value };
    setGrades(newGrades);
  };

  const addSubject = () => {
    if (!isAdmin) return; // Prevent adding if not admin
    if (grades.length < MAX_SUBJECT_ROWS) {
      setGrades([...grades, { subject: '', grade: '', credits: '' }]);
      setEditRows([...editRows, true]);
    }
  };

  const applyToAll = () => {
    if (!isAdmin) return; // Prevent applying if not admin
    
    const newGrades = grades.map(row => ({
      ...row,
      ...(applyToAllGrade && { grade: applyToAllGrade }),
      ...(applyToAllCredits && { credits: applyToAllCredits })
    }));
    
    setGrades(newGrades);
    setMessage('Applied values to all subjects successfully.');
  };

  const deleteSubject = (index) => {
    if (!isAdmin) return; // Prevent deleting if not admin
    const newGrades = grades.filter((_, i) => i !== index);
    setGrades(newGrades);
    const newEditRows = editRows.filter((_, i) => i !== index);
    setEditRows(newEditRows);
  };

  const toggleEdit = (index) => {
    if (!isAdmin) return; // Prevent toggling edit if not admin
    const newEditRows = [...editRows];
    newEditRows[index] = !newEditRows[index];
    setEditRows(newEditRows);
  };

  const semesters = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2', '4-1', '4-2'];

  // Helper function to calculate SGPA, percentage, total points, and total credits for a semester
  const calculateSemesterDetails = (grades) => {
    const gradePointsMap = {
      'S': 10,
      'A': 9,
      'B': 8,
      'C': 7,
      'D': 6,
      'E': 5,
      'F': 0,
      'Y': 0,
    };
    let totalPoints = 0;
    let totalCredits = 0;

    grades.forEach(({ grade, credits }) => {
      const creditNum = Number(credits);
      if (grade && gradePointsMap[grade.toUpperCase()] !== undefined && !isNaN(creditNum) && creditNum >= 0) {
        totalPoints += gradePointsMap[grade.toUpperCase()] * creditNum;
        totalCredits += creditNum;
      }
    });

    const sgpa = totalCredits > 0 ? totalPoints / totalCredits : 0;
    const percentage = sgpa > 0 ? (sgpa * 10) - 0.5 : 0;

    return {
      sgpa: sgpa.toFixed(2),
      percentage: percentage.toFixed(2),
      totalPoints,
      totalCredits,
    };
  };

  const validateRollNumber = (roll) => {
    const validFormat = /^\d{2}[A-Za-z]{2}\d[A-Za-z]\d{4}$/;
    return validFormat.test(roll);
  };

  const [isRollValid, setIsRollValid] = React.useState(false);

  const handleRollNumberChange = (e) => {
    const value = e.target.value;
    setRollNumber(value);
    setMessage('');
    setIsRollValid(validateRollNumber(value));
  };

  useEffect(() => {
    if (selectedSemester && validateRollNumber(rollNumber)) {
      loadTableData(rollNumber, selectedSemester);
    } else if (selectedSemester) {
      const emptyRows = Array.from({ length: INITIAL_SUBJECT_ROWS }, () => ({ subject: '', grade: '', credits: '' }));
      setGrades(emptyRows);
      setEditRows(Array(emptyRows.length).fill(true));
      setMessage('Please enter a valid roll number.');
    }
  }, [selectedSemester, rollNumber]);


  const calculateCGPA = () => {
    // Calculate SGPA for current semester
    let semesterTotalPoints = 0;
    let semesterTotalCredits = 0;

    grades.forEach(({ grade, credits }) => {
      const creditNum = Number(credits);
      const gradePointsMap = {
        'S': 10,
        'A': 9,
        'B': 8,
        'C': 7,
        'D': 6,
        'E': 5,
        'F': 0,
        'Y': 0,
      };
      if (grade && gradePointsMap[grade.toUpperCase()] !== undefined && !isNaN(creditNum) && creditNum >= 0) {
        semesterTotalPoints += gradePointsMap[grade.toUpperCase()] * creditNum;
        semesterTotalCredits += creditNum;
      }
    });

    if (semesterTotalCredits === 0) {
      setMessage('Please enter valid grades and credits to calculate SGPA.');
      return;
    }

    const sgpa = semesterTotalPoints / semesterTotalCredits;

    // Calculate cumulative CGPA across all semesters using SGPA * totalCredits
    let cumulativePoints = 0;
    let cumulativeCredits = 0;

    Object.entries(semesterDetails).forEach(([sem, { sgpa, totalCredits, percentage }]) => {
      const sgpaNum = Number(sgpa);
      const creditsNum = Number(totalCredits);
      if (!isNaN(sgpaNum) && !isNaN(creditsNum) && creditsNum > 0) {
        cumulativePoints += sgpaNum * creditsNum;
        cumulativeCredits += creditsNum;
      }
    });

    // Include current semester in cumulative calculation if not already included
    if (!semesterDetails[selectedSemester]) {
      cumulativePoints += sgpa * semesterTotalCredits;
      cumulativeCredits += semesterTotalCredits;
    }

    const cgpa = cumulativeCredits > 0 ? (cumulativePoints / cumulativeCredits) : 0;

    // Calculate overall percentage based on CGPA using user formula
    const overallPercentage = cgpa > 0 ? (cgpa * 10) - 0.5 : 0;

    // Calculate semester percentage for current semester
    const semesterPercentage = sgpa > 0 ? (sgpa * 10) - 0.5 : 0;

    // Update semester details for current semester
    setSemesterDetails(prevDetails => ({
      ...prevDetails,
      [selectedSemester]: {
        grades: [...grades],
        sgpa: sgpa.toFixed(2),
        cgpa: cgpa.toFixed(2),
        totalPoints: semesterTotalPoints,
        totalCredits: semesterTotalCredits,
        percentage: semesterPercentage.toFixed(2)
      }
    }));
  };

  // Automatically calculate CGPA when grades, selectedSemester, and rollNumber are valid
  React.useEffect(() => {
    if (selectedSemester && validateRollNumber(rollNumber)) {
      calculateCGPA();
    }
  }, [grades, selectedSemester, rollNumber]);

  const handleKeyDown = (e, rowIndex, col) => {
    const cols = ['subject', 'grade', 'credits'];
    const colIndex = cols.indexOf(col);
    let newRow = rowIndex;
    let newCol = colIndex;

    switch (e.key) {
      case 'Enter':
        e.preventDefault();
        newRow = rowIndex + 1 < grades.length ? rowIndex + 1 : rowIndex;
        break;
      case 'ArrowDown':
        e.preventDefault();
        newRow = rowIndex + 1 < grades.length ? rowIndex + 1 : rowIndex;
        break;
      case 'ArrowUp':
        e.preventDefault();
        newRow = rowIndex - 1 >= 0 ? rowIndex - 1 : rowIndex;
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (colIndex < cols.length - 1) {
          newCol = colIndex + 1;
        } else if (rowIndex + 1 < grades.length) {
          newCol = 0;
          newRow = rowIndex + 1;
        }
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (colIndex > 0) {
          newCol = colIndex - 1;
        } else if (rowIndex - 1 >= 0) {
          newCol = cols.length - 1;
          newRow = rowIndex - 1;
        }
        break;
      default:
        return;
    }

    const nextInput = document.querySelector(
      `input[data-row="${newRow}"][data-col="${cols[newCol]}"]`
    );
    if (nextInput) {
      nextInput.focus();
    }
  };

  // Save table data and profile data to Firestore
  const saveTable = async ({ silent = false } = {}) => {
    if (!rollNumber || !selectedSemester) {
      if (!silent) {
        setMessage('Please enter a valid roll number and select a semester before saving.');
      }
      return;
    }
    try {
      console.log('Saving data to Firestore...');
      const docRef = doc(db, 'students', rollNumber);
      const dataToSave = {
        semesters: {
          [selectedSemester]: grades,
        },
      };
      await setDoc(docRef, dataToSave, { merge: true });
      if (!silent) {
        setMessage('Data saved successfully.');
      }
      console.log('Data saved successfully.');
    } catch (error) {
      setMessage('Error saving data: ' + error.message);
      console.error('Error saving data:', error);
    }
  };

  // Copy semester data to other students based on iteration count
  const copySemesterToStudents = async (iterationCount) => {
    if (!rollNumber || !selectedSemester) {
      setMessage('Please enter a valid roll number and select a semester before copying.');
      return;
    }
    const rollPrefix = rollNumber.slice(0, 8).toLowerCase(); // e.g., "23hr1a30"
    const rollSuffix = rollNumber.slice(8); // e.g., "39"
    if (rollPrefix.length !== 8 || rollSuffix.length !== 2) {
      setMessage('Invalid roll number format for copying.');
      return;
    }
    const maxIter = Number(iterationCount);
    if (isNaN(maxIter) || maxIter < 1) {
      setMessage('Please enter a valid positive number for iteration count.');
      return;
    }
    try {
      for (let i = 1; i <= maxIter; i++) {
        const suffix = i.toString().padStart(2, '0');
        if (suffix === rollSuffix) continue; // skip current roll number
        const otherRoll = rollPrefix + suffix;
        const otherDocRef = doc(db, 'students', otherRoll);
        const otherDocSnap = await getDoc(otherDocRef);
        if (otherDocSnap.exists()) {
          const otherData = otherDocSnap.data();
          if (otherData.semesters && otherData.semesters[selectedSemester] && otherData.semesters[selectedSemester].some(sub => sub.subject && sub.subject.trim() !== '')) {
            // Data exists for this semester, skip copying
            continue;
          }
        }
        // Copy subject and credit data (grades) for the semester
        const copyData = {
          semesters: {
            [selectedSemester]: grades.map(({ subject, credits }) => ({ subject, grade: '', credits })),
          },
        };
        try {
          await setDoc(otherDocRef, copyData, { merge: true });
          console.log(`Copied data to roll number ${otherRoll} for semester ${selectedSemester}`);
        } catch (copyError) {
          console.error(`Error copying data to roll number ${otherRoll}:`, copyError);
        }
      }
      setMessage(`Copied semester data to ${maxIter} students successfully.`);
    } catch (error) {
      setMessage('Error copying semester data: ' + error.message);
      console.error('Error copying semester data:', error);
    }
  };

  // Load table data from Firestore based on roll number and semester
  const loadTableData = async (roll, semester) => {
    isLoadingTableDataRef.current = true;
    try {
      const docRef = doc(db, 'students', roll);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.semesters && data.semesters[semester]) {
          const loadedGrades = data.semesters[semester];
          setGrades(loadedGrades);
          setEditRows(Array(loadedGrades.length).fill(true));
          setMessage('Data loaded for semester ' + semester);
        } else {
          const emptyRows = Array.from({ length: INITIAL_SUBJECT_ROWS }, () => ({ subject: '', grade: '', credits: '' }));
          setGrades(emptyRows);
          setEditRows(Array(emptyRows.length).fill(true));
          setMessage('No data found for semester ' + semester);
        }
      } else {
        const emptyRows = Array.from({ length: INITIAL_SUBJECT_ROWS }, () => ({ subject: '', grade: '', credits: '' }));
        setGrades(emptyRows);
        setEditRows(Array(emptyRows.length).fill(true));
        setMessage('No data found for roll number ' + roll);
      }
    } catch (error) {
      setMessage('Error loading data: ' + error.message);
    } finally {
      isLoadingTableDataRef.current = false;
    }
  };

  useEffect(() => {
    if (!isAdmin || !selectedSemester || !isRollValid || isLoadingTableDataRef.current) {
      return;
    }

    const autoSaveTimer = setTimeout(() => {
      saveTable({ silent: true });
    }, 700);

    return () => clearTimeout(autoSaveTimer);
  }, [grades, selectedSemester, rollNumber, isAdmin, isRollValid]);

  return (
    <div className="table-container">
      <h2>SGPA & CGPA Calculator</h2>
      <label htmlFor="rollNumber">Enter Roll Number (e.g., 23HR1A3039):</label>
      <input
        type="text"
        id="rollNumber"
        placeholder="Enter roll number"
        value={rollNumber}
        onChange={handleRollNumberChange}
      />
      {isRollValid && (
        <div className="semester-buttons">
          {semesters.map((sem) => (
            <button
              key={sem}
              className={`semester-button ${selectedSemester === sem ? 'selected-semester' : ''}`}
              onClick={() => {
                if (typeof onSemesterChange === 'function') {
                  onSemesterChange(sem);
                }
              }}
              type="button"
            >
              {sem}
            </button>
          ))}
        </div>
      )}
      {selectedSemester && (
        <div className="table-wrapper">
          <div className="table-left">
            <h3>Current Semester Details ({selectedSemester})</h3>
            <table>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Grade (A-F)</th>
                  <th>Credit Hours</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((row, index) => (
                  <tr key={index}>
                    <td>
                      <input
                        type="text"
                        placeholder={row.subject && row.subject.trim() !== '' ? '' : `Subject ${index + 1}`}
                        value={row.subject}
                        onChange={(e) => handleInputChange(index, 'subject', e.target.value)}
                        disabled={!editRows[index] || !isAdmin}
                        data-row={index}
                        data-col="subject"
                        onKeyDown={(e) => handleKeyDown(e, index, 'subject')}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="grade"
                        placeholder={row.grade && row.grade.trim() !== '' ? '' : "Grade (e.g., A, B+)"}
                        value={row.grade}
                        onChange={(e) => handleInputChange(index, 'grade', e.target.value)}
                        disabled={!editRows[index] || !isAdmin}
                        data-row={index}
                        data-col="grade"
                        onKeyDown={(e) => handleKeyDown(e, index, 'grade')}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="credits"
                        placeholder={row.credits !== '' && row.credits !== null && row.credits !== undefined ? '' : "Credits"}
                        value={row.credits}
                        onChange={(e) => handleInputChange(index, 'credits', e.target.value)}
                        disabled={!editRows[index] || !isAdmin}
                        data-row={index}
                        data-col="credits"
                        onKeyDown={(e) => handleKeyDown(e, index, 'credits')}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {isAdmin && (
              <div style={{ marginTop: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={addSubject}
                  disabled={grades.length >= MAX_SUBJECT_ROWS}
                  className="semester-button"
                >
                  Add Subject
                </button>
                <span style={{ fontSize: '13px', color: '#4b5b75' }}>
                  {grades.length}/{MAX_SUBJECT_ROWS} subjects
                </span>
              </div>
            )}
          </div>
          <div className="table-right">
            <h3>All Semesters Details</h3>
            {Object.keys(semesterDetails).length > 0 ? (
              <table>
                <thead>
                  <tr>
              <th>Semester</th>
              <th>SGPA</th>
              {/* Removed CGPA column */}
              <th>Percentage</th>
              <th>Total Points</th>
              <th>Total Credits</th>
                  </tr>
                </thead>
                <tbody>
                  {semesters.map((sem) => {
                    const details = semesterDetails[sem];
                    if (details) {
                      return (
                        <tr key={sem}>
                          <td>{sem}</td>
                          <td>{details.sgpa}</td>
                          {/* Removed CGPA cell */}
                          <td>{details.percentage}%</td>
                          <td>{details.totalPoints}</td>
                          <td>{details.totalCredits}</td>
                        </tr>
                      );
                    } else {
                      // Show empty or zero values for semesters without data
                      return (
                        <tr key={sem}>
                          <td>{sem}</td>
                          <td>0.00</td>
                          {/* Removed CGPA cell */}
                          <td>0.00%</td>
                          <td>0</td>
                          <td>0</td>
                        </tr>
                      );
                    }
                  })}
          </tbody>
              </table>
            ) : (
              <p>No semester details available.</p>
            )}
          </div>
          {/* New section to show overall CGPA */}
          {Object.keys(semesterDetails).length > 0 && (
            <div className="overall-cgpa-section" style={{ marginTop: '20px', fontWeight: 'bold', fontSize: '18px', color: '#003366' }}>
          Overall CGPA: {(() => {
            let totalPoints = 0;
            let totalCredits = 0;
            Object.values(semesterDetails).forEach(({ sgpa, totalCredits }) => {
              const sgpaNum = Number(sgpa);
              const creditsNum = Number(totalCredits);
              if (!isNaN(sgpaNum) && !isNaN(creditsNum) && creditsNum > 0) {
                totalPoints += sgpaNum * creditsNum;
                totalCredits += creditsNum;
              }
            });
            return totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : 'N/A';
          })()}
        </div>
      )}
        </div>
      )} 
      {message && <div className="message-box">{message}</div>}
    </div>
  );
};

export default Table;
