"use client"

import { useState, useEffect } from "react"
import axios from "axios"
import "./AdminComponents.css"

function EvaluationDashboard() {
  const [exams, setExams] = useState([])
  const [selectedExam, setSelectedExam] = useState(null)
  const [attempts, setAttempts] = useState([])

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

  const fetchAttempts = async (examId) => {
    try {
      const token = localStorage.getItem("token")
      const response = await axios.get(
        `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/admin/exam/${examId}/attempts`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setAttempts(response.data)
    } catch (err) {
      console.log("Failed to fetch attempts:", err)
    }
  }

  return (
    <div className="evaluation-dashboard">
      <div className="section-header">
        <h2>Evaluation & Reports</h2>
      </div>

      <div className="evaluation-container">
        <div className="exam-selector">
          <h3>Select Exam</h3>
          <div className="exam-list">
            {exams.map((exam) => (
              <button
                key={exam.id}
                className={`exam-item ${selectedExam?.id === exam.id ? "active" : ""}`}
                onClick={() => {
                  setSelectedExam(exam)
                  fetchAttempts(exam.id)
                }}
              >
                {exam.title}
              </button>
            ))}
          </div>
        </div>

        {selectedExam && (
          <div className="results-section">
            <h3>{selectedExam.title} - Results</h3>
            <div className="results-table">
              <table>
                <thead>
                  <tr>
                    <th>Student Name</th>
                    <th>Status</th>
                    <th>Score</th>
                    <th>Violations</th>
                    <th>Recording</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {attempts.map((attempt) => (
                    <tr key={attempt.id}>
                      <td>{attempt.student?.name}</td>
                      <td>
                        <span className={`status-badge ${attempt.status}`}>{attempt.status}</span>
                      </td>
                      <td>{attempt.total_score.toFixed(1)}</td>
                      <td>{attempt.violation_count}</td>
                      <td>
                        {attempt.recording_url ? (
                          <a href={attempt.recording_url} target="_blank" rel="noopener noreferrer" className="link">
                            View
                          </a>
                        ) : (
                          "N/A"
                        )}
                      </td>
                      <td>
                        <button className="review-btn">Review</button>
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

export default EvaluationDashboard
