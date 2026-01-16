"use client"

import { useState, useEffect } from "react"
import api from "../../utils/api"
import { useParams, useNavigate } from "react-router-dom"
import "./ExamAccessPage.css"

function ExamAccessPage({ user }) {
  const { link } = useParams()
  const [exam, setExam] = useState(null)
  const [assignment, setAssignment] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const navigate = useNavigate()

  useEffect(() => {
    const fetchExam = async () => {
      try {
        const response = await api.get(`/api/student/exam/${link}`)
        setAssignment(response.data)
        setExam(response.data.exam)
      } catch (err) {
        setError("Failed to load exam. Invalid or expired link.")
      } finally {
        setLoading(false)
      }
    }

    fetchExam()
  }, [link])

  const handleStartExam = async () => {
    try {
      const response = await api.post(`/api/student/exam/${assignment.exam_id}/start`);
      navigate(`/exam/${response.data.id}`)
    } catch (err) {
      setError("Failed to start exam")
    }
  }

  if (loading) {
    return <div className="loading">Loading exam...</div>
  }

  if (error) {
    return <div className="error-page">{error}</div>
  }

  return (
    <div className="exam-access-container">
      <div className="exam-access-card">
        <h1>{exam?.title}</h1>
        <p className="description">{exam?.description}</p>

        <div className="exam-details">
          <div className="detail-item">
            <span className="label">Duration:</span>
            <span className="value">{exam?.duration_minutes} minutes</span>
          </div>
          <div className="detail-item">
            <span className="label">Questions:</span>
            <span className="value">{exam?.questions?.length || 0}</span>
          </div>
          <div className="detail-item">
            <span className="label">Passing Score:</span>
            <span className="value">{exam?.passing_score}%</span>
          </div>
          <div className="detail-item">
            <span className="label">Screen Recording:</span>
            <span className="value">{exam?.enable_screen_recording ? "Required" : "Not Required"}</span>
          </div>
        </div>

        <div className="restrictions">
          <h3>Exam Restrictions:</h3>
          <ul>
            <li>Fullscreen mode is mandatory</li>
            <li>Tab switching is not allowed</li>
            <li>Right-click and copy/paste are disabled</li>
            <li>Screen recording will be active</li>
            <li>Violations may result in automatic termination</li>
          </ul>
        </div>

        <button onClick={handleStartExam} className="start-btn">
          Start Exam
        </button>
      </div>
    </div>
  )
}

export default ExamAccessPage
