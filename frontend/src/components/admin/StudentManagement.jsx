"use client"

import { useState, useEffect } from "react"
import axios from "axios"
import "./AdminComponents.css"

function StudentManagement() {
  const [exams, setExams] = useState([])
  const [selectedExam, setSelectedExam] = useState(null)
  const [students, setStudents] = useState([])
  const [studentEmail, setStudentEmail] = useState("")

  useEffect(() => {
    fetchExams()
  }, [])

  const fetchExams = async () => {
    try {
      const token = localStorage.getItem("token")
      const user = JSON.parse(localStorage.getItem("user"))
      const response = await axios.get(
        `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/exam/admin/${user.id}`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setExams(response.data)
    } catch (err) {
      console.log("Failed to fetch exams:", err)
    }
  }

  const fetchStudents = async (examId) => {
    try {
      const token = localStorage.getItem("token")
      const response = await axios.get(
        `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/admin/exam/${examId}/assignments`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setStudents(response.data)
    } catch (err) {
      console.log("Failed to fetch students:", err)
    }
  }

  const handleExamSelect = (exam) => {
    setSelectedExam(exam)
    fetchStudents(exam.id)
  }

  const addStudent = async (e) => {
    e.preventDefault()
    if (!selectedExam) return

    try {
      const token = localStorage.getItem("token")
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/admin/exam/${selectedExam.id}/student`,
        { studentEmail },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setStudents([...students, response.data])
      setStudentEmail("")
    } catch (err) {
      console.log("Failed to add student:", err)
      alert("Failed to add student")
    }
  }

  return (
    <div className="student-management">
      <div className="section-header">
        <h2>Student Management</h2>
      </div>

      <div className="management-container">
        <div className="exam-selector">
          <h3>Select Exam</h3>
          <div className="exam-list">
            {exams.map((exam) => (
              <button
                key={exam.id}
                className={`exam-item ${selectedExam?.id === exam.id ? "active" : ""}`}
                onClick={() => handleExamSelect(exam)}
              >
                {exam.title}
              </button>
            ))}
          </div>
        </div>

        {selectedExam && (
          <div className="student-section">
            <h3>{selectedExam.title} - Students</h3>

            <form onSubmit={addStudent} className="add-student-form">
              <input
                type="email"
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="Enter student email"
                required
              />
              <button type="submit" className="submit-btn">
                Add Student
              </button>
            </form>

            <div className="students-table">
              <table>
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Exam Link</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((assignment) => (
                    <tr key={assignment.id}>
                      <td>{assignment.student?.name}</td>
                      <td>{assignment.student?.email}</td>
                      <td>
                        <span className={`status-badge ${assignment.status}`}>{assignment.status}</span>
                      </td>
                      <td>
                        <code className="link-code">{assignment.unique_link}</code>
                        <button
                          className="copy-btn"
                          onClick={() => {
                            const link = `${window.location.origin}/exam/access/${assignment.unique_link}`
                            navigator.clipboard.writeText(link)
                            alert("Link copied!")
                          }}
                        >
                          Copy
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default StudentManagement
