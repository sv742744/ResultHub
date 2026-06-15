import React, { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import './StaffPage.css';

const StaffPage = ({ user }) => {
  const [regulation, setRegulation] = useState('R25');
  const [students, setStudents] = useState([]);
  const [studentsWithResults, setStudentsWithResults] = useState([]);
  const [semesterData, setSemesterData] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedSemesterFailedSubjects, setSelectedSemesterFailedSubjects] = useState(null);
  const [subjectNamesMap, setSubjectNamesMap] = useState({});

  useEffect(() => {
    const fetchStudents = async () => {
      // Removed user check to allow fetching regardless of authentication
      try {
        const studentsCollection = collection(db, 'students');
        const studentsSnapshot = await getDocs(studentsCollection);
        const studentsList = studentsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        // Calculate results for each student and their semesters
        const studentsWithResults = studentsList.map(student => {
          if (!student.semesters) return { ...student, semesterResults: [] };

          const semesterResults = Object.entries(student.semesters).map(([semesterKey, subjects]) => {
            let failCount = 0;
            let totalCredits = 0;
            let totalGradePoints = 0;

            const gradePointsMap = { s: 10, a: 9, b: 8, c: 7, d: 6, e: 5, f: 0 };

            for (const subjectKey in subjects) {
              const subject = subjects[subjectKey];
              const grade = subject.grade.toLowerCase();
              const credits = Number(subject.credits) || 0;
              totalCredits += credits;
              const gradePoint = gradePointsMap[grade] || 0;
              totalGradePoints += gradePoint * credits;

              if (grade === 'f') {
                failCount++;
              }
            }

            const sgpa = totalCredits > 0 ? totalGradePoints / totalCredits : 0;
            const percentage = sgpa > 0 ? ((sgpa - 0.75) * 10).toFixed(2) : 0;
            const status = failCount > 0 ? 'Fail' : 'Pass';
            const backlogs = failCount;

            return {
              semester: semesterKey,
              status,
              percentage,
              backlogs
            };
          });

          return { ...student, semesterResults };
        });

        setStudents(studentsList);
        setStudentsWithResults(studentsWithResults);
      } catch (error) {
        console.error('Error fetching students:', error);
      }
    };

    fetchStudents();
  }, []);

  const handleRegulationChange = (e) => {
    setRegulation(e.target.value);
  };

  const handleStudentClick = (student) => {
    if (student.semesters) {
      // Use precomputed semesterResults if available
      if (student.semesterResults) {
        setSemesterData(student.semesterResults);
      } else {
        setSemesterData([]);
      }
    } else {
      setSemesterData([]);
    }
    setSelectedStudent(student);
    setSelectedSemesterFailedSubjects(null);

    // Fetch subject names for the selected student
    if (student.subjects) {
      setSubjectNamesMap(student.subjects);
    } else {
      setSubjectNamesMap({});
    }
  };

  const handleBacklogsClick = (semesterKey) => {
    console.log('Backlogs clicked for semester:', semesterKey);
    if (!selectedStudent || !selectedStudent.semesters) {
      console.log('No selected student or semesters');
      setSelectedSemesterFailedSubjects(null);
      return;
    }
    const subjects = selectedStudent.semesters[semesterKey];
    if (!subjects) {
      console.log('No subjects found for semester:', semesterKey);
      setSelectedSemesterFailedSubjects(null);
      return;
    }
    const failedSubjects = Object.entries(subjects)
      .filter(([_, subject]) => {
        const isFail = subject.grade.toLowerCase() === 'f';
        if (isFail) {
          console.log('Failed subject found:', subject);
        }
        return isFail;
      })
      .map(([subjectKey, subject]) => ({
        subjectKey,
        ...subject
      }));
    console.log('Failed subjects:', failedSubjects);
    setSelectedSemesterFailedSubjects(failedSubjects);
  };

  // Temporarily show all students without filtering for debugging
  const filteredStudents = studentsWithResults;

  return (
    <>
        <label htmlFor="regulation-select" className="label">
          Select Regulation:
        </label>
        <select
          id="regulation-select"
          value={regulation}
          onChange={handleRegulationChange}
          className="select-regulation"
        >
          <option value="" disabled>
            Select regulation
          </option>
          <option value="R25">R25</option>
          <option value="R24">R24</option>
          <option value="R23">R23</option>
          <option value="R22">R22</option>
          <option value="R21">R21</option>
        </select>
      <>
        {/* Removed table-container div wrapping Students table */}
        {/* Students table JSX will be placed directly here if needed */}
        {/* Removed table-container div wrapping Semester table */}
        {/* Semester table JSX will be placed directly here if needed */}
      </>
      <div className="custom-layout-container">
        <div className="left-div">
          <table className="students-table">
            <thead>
              <tr>
                <th>Students</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length > 0 ? (
                filteredStudents.map((student) => (
                  <tr key={student.id} onClick={() => handleStudentClick(student)} style={{ cursor: 'pointer' }}>
                    <td>{student.id}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td>No students available</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="right-div">
          <div className="right-top-div">
            <table className="semester-table">
              <thead>
                <tr>
                  <th>Semester</th>
                  <th>Status</th>
                  <th>Percentage</th>
                  <th>Backlogs</th>
                </tr>
              </thead>
              <tbody>
                {semesterData.length > 0 ? (
                  semesterData.map((sem) => (
                    <tr key={sem.semester}>
                      <td>{sem.semester}</td>
                      <td>{sem.status}</td>
                      <td>{sem.percentage}</td>
                      <td
                        style={{ cursor: sem.backlogs > 0 ? 'pointer' : 'default', color: sem.backlogs > 0 ? 'red' : 'black' }}
                        onClick={() => {
                          console.log('Backlogs cell clicked, backlogs:', sem.backlogs);
                          if (sem.backlogs > 0) {
                            handleBacklogsClick(sem.semester);
                          }
                        }}
                      >
                        {sem.backlogs}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4">Select a student to view semester details</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="right-bottom-div">
            {selectedSemesterFailedSubjects && selectedSemesterFailedSubjects.length > 0 && (
              <div className="failed-subjects-container">
                <h3>Failed Subjects</h3>
                <button onClick={() => setSelectedSemesterFailedSubjects(null)}>Close</button>
                <table className="failed-subjects-table">
                  <thead>
                    <tr>
                      <th className="highlight-subject">Subject</th>
                      <th>Grade</th>
                      <th>Credits</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedSemesterFailedSubjects.map((subject) => (
                      <tr key={subject.subjectKey}>
                        <td>{subject.subject || subjectNamesMap[subject.subjectKey] || subject.subjectKey}</td>
                        <td>{subject.grade}</td>
                        <td>{subject.credits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default StaffPage;

