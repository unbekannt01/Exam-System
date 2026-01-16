/* eslint-disable react-hooks/exhaustive-deps */
"use client"

import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import axios from "axios"
import "./ReattemptRequestPage.css"

function ReattemptRequestPage({ user }) {
  const { examId } = useParams()
  const navigate = useNavigate()
  const [reason, setReason] = useState("")
  const [exam, setExam] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  useEffect(() => {
    fetchExamDetails()
  }, [examId])

  const fetchExamDetails = async () => {
    try {
      const historyResponse = await axios.get(`${API_URL}/api/student/exams/history`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      const examAttempt = historyResponse.data.find((attempt) => attempt.exam_id === examId)

      if (examAttempt) {
        setExam({
          id: examAttempt.exam_id,
          title: examAttempt.title,
          description: examAttempt.description,
        })
      } else {
        setError("Exam not found in your history")
      }
    } catch (error) {
      console.error("[v0] Error fetching exam:", error)
      setError("Could not load exam details")
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!reason.trim()) {
      alert("Please provide a reason for re-attempt request")
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      await axios.post(
        `${API_URL}/api/student/exam/${examId}/request-reattempt`,
        { reason },
        { headers: { Authorization: `Bearer ${token}` } },
      )
      alert("Re-attempt request submitted successfully! Admin will review your request.")
      navigate("/student")
    } catch (error) {
      console.error("[v0] Error submitting request:", error)
      const errorMessage = error.response?.data?.error || "Error submitting request"
      setError(errorMessage)
      alert(errorMessage)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="reattempt-container">
        <div className="loading">Loading...</div>
      </div>
    )
  }

  return (
    <div className="reattempt-container">
      <div className="reattempt-card">
        <h1>Request Re-attempt</h1>
        {exam && (
          <div className="exam-info">
            <h2>{exam.title}</h2>
            <p>{exam.description}</p>
          </div>
        )}
        {error && (
          <div
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: "8px",
              padding: "12px",
              marginBottom: "20px",
              color: "#dc2626",
            }}
          >
            {error}
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="reason">Reason for Re-attempt *</label>
            <textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Please explain why you need to retake this exam..."
              rows={6}
              required
            />
          </div>
          <div className="form-actions">
            <button type="button" onClick={() => navigate("/student")} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn btn-primary">
              {submitting ? "Submitting..." : "Submit Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ReattemptRequestPage
