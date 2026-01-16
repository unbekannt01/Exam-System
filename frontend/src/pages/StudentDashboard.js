"use client"

import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import axios from "axios"
import "./Dashboard.css"

function StudentDashboard({ user, onLogout }) {
  const [exams, setExams] = useState([])
  const [examHistory, setExamHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("available")
  const navigate = useNavigate()
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  useEffect(() => {
    if (activeTab === "available") {
      fetchExams()
    } else {
      fetchExamHistory()
    }
  }, [activeTab])

  const fetchExams = async () => {
    try {
      setLoading(true)
      const response = await axios.get(`${API_URL}/api/student/exams/available`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      console.log("Fetched exams:", response.data)
      // Filter out exams without access_link and log them
      const validExams = response.data.filter(exam => {
        if (!exam.access_link) {
          console.warn(`Exam ${exam.id} (${exam.title}) has no access_link`)
        }
        return exam.access_link
      })
      setExams(validExams)
      
      if (response.data.length > validExams.length) {
        console.warn(`${response.data.length - validExams.length} exams were filtered out due to missing access_link`)
      }
    } catch (error) {
      console.error("Error fetching exams:", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchExamHistory = async () => {
    try {
      setLoading(true)
      const response = await axios.get(`${API_URL}/api/student/exams/history`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setExamHistory(response.data)
    } catch (error) {
      console.error("Error fetching exam history:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleStartExam = async (examId, accessLink) => {
    try {
      // Navigate using access link instead of exam ID
      navigate(`/exam/${accessLink}`)
    } catch (error) {
      console.error("Error starting exam:", error)
      alert("Error starting exam. Please try again.")
    }
  }

  const handleRequestReattempt = (examId) => {
    navigate(`/student/exam/${examId}/request-reattempt`)
  }

  const formatDate = (dateString) => {
    if (!dateString) return "N/A"
    return new Date(dateString).toLocaleString()
  }

  return (
    <div className="dashboard-container">
      <div className="header">
        <h1>Student Dashboard</h1>
        <div className="header-right">
          <span>Welcome, {user.name}</span>
          <button onClick={onLogout} className="logout-btn">
            Logout
          </button>
        </div>
      </div>

      <div className="container">
        <div className="tabs">
          <button
            className={`tab-btn ${activeTab === "available" ? "active" : ""}`}
            onClick={() => setActiveTab("available")}
          >
            Available Exams
          </button>
          <button
            className={`tab-btn ${activeTab === "history" ? "active" : ""}`}
            onClick={() => setActiveTab("history")}
          >
            Exam History
          </button>
        </div>

        {activeTab === "available" && (
          <>
            <h2>Available Exams</h2>
            {loading ? (
              <p>Loading exams...</p>
            ) : exams.length === 0 ? (
              <div className="card">
                <p>No exams assigned to you yet.</p>
              </div>
            ) : (
              <div className="grid">
                {exams.map((exam) => (
                  <div key={exam.id} className="card exam-card">
                    <h3>{exam.title}</h3>
                    <p>{exam.description}</p>
                    <div className="exam-details">
                      <span>Duration: {exam.duration_minutes} minutes</span>
                      <span>Passing Score: {exam.passing_score}%</span>
                    </div>
                    <button 
                      onClick={() => {
                        console.log("Starting exam:", { id: exam.id, access_link: exam.access_link })
                        if (!exam.access_link) {
                          alert("Exam access link not available. Please contact admin.")
                          return
                        }
                        // Use access_link for navigation, not exam ID
                        handleStartExam(exam.id, exam.access_link)
                      }} 
                      className="btn btn-primary"
                      disabled={!exam.access_link}
                    >
                      Start Exam
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === "history" && (
          <>
            <h2>Exam History</h2>
            {loading ? (
              <p>Loading history...</p>
            ) : examHistory.length === 0 ? (
              <div className="card">
                <p>No exam history available.</p>
              </div>
            ) : (
              <div className="history-list">
                {examHistory.map((attempt) => (
                  <div key={attempt.id} className="card history-card">
                    <div className="history-header">
                      <h3>{attempt.title}</h3>
                      <span className={`status-badge ${attempt.status}`}>{attempt.status}</span>
                    </div>
                    <p className="description">{attempt.description}</p>
                    <div className="history-details">
                      <div className="detail-item">
                        <span className="label">Started:</span>
                        <span className="value">{formatDate(attempt.start_time)}</span>
                      </div>
                      {attempt.end_time && (
                        <div className="detail-item">
                          <span className="label">Completed:</span>
                          <span className="value">{formatDate(attempt.end_time)}</span>
                        </div>
                      )}
                      {attempt.score !== null && (
                        <div className="detail-item">
                          <span className="label">Score:</span>
                          <span className={`value score ${attempt.score >= attempt.passing_score ? "pass" : "fail"}`}>
                            {attempt.score}%
                          </span>
                        </div>
                      )}
                      <div className="detail-item">
                        <span className="label">Questions Answered:</span>
                        <span className="value">{attempt.questions_answered || 0}</span>
                      </div>
                    </div>
                    <div className="history-actions">
                      {attempt.status === "completed" && (
                        <button
                          onClick={() => navigate(`/student/exam/${attempt.exam_id}/results`)}
                          className="btn btn-secondary"
                        >
                          View Results
                        </button>
                      )}
                      {attempt.status === "completed" && (
                        <button
                          onClick={() => handleRequestReattempt(attempt.exam_id)}
                          className="btn btn-outline"
                        >
                          Request Re-attempt
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default StudentDashboard
