/* eslint-disable react-hooks/exhaustive-deps */
"use client"

import { useState, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import axios from "axios"
import "./ResultsPage.css"

function ResultsPage({ user }) {
  const [exam, setExam] = useState(null)
  const [attempt, setAttempt] = useState(null)
  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { examId } = useParams()
  const navigate = useNavigate()

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  useEffect(() => {
    fetchResults()
  }, [examId])

  const fetchResults = async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await axios.get(`${API_URL}/api/student/exam/${examId}/results`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      console.log("[v0] Results data:", response.data)
      setExam(response.data.exam)
      setAttempt(response.data.attempt)
      setQuestions(response.data.questions)
    } catch (error) {
      console.error("[v0] Error fetching results:", error)
      if (error.response?.status === 404) {
        setError("No completed exam found. Please complete the exam first.")
      } else {
        setError(error.response?.data?.error || "Error loading results")
      }
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading your results...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="results-page">
        <div className="results-header">
          <h1>Exam Results</h1>
          <button onClick={() => navigate("/student")} className="back-btn">
            Back to Dashboard
          </button>
        </div>
        <div className="results-container">
          <div
            className="error-card"
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: "12px",
              padding: "30px",
              textAlign: "center",
            }}
          >
            <p style={{ color: "#dc2626", fontSize: "18px" }}>{error}</p>
            <button
              onClick={() => navigate("/student")}
              style={{
                marginTop: "20px",
                padding: "12px 24px",
                background: "#667eea",
                color: "white",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                fontSize: "16px",
              }}
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (!attempt || !exam) {
    return (
      <div className="results-page">
        <div className="results-header">
          <h1>Exam Results</h1>
          <button onClick={() => navigate("/student")} className="back-btn">
            Back to Dashboard
          </button>
        </div>
        <div className="results-container">
          <div
            className="error-card"
            style={{
              background: "#fef2f2",
              border: "1px solid #fecaca",
              borderRadius: "12px",
              padding: "30px",
              textAlign: "center",
            }}
          >
            <p style={{ color: "#dc2626", fontSize: "18px" }}>No results found for this exam.</p>
            <button
              onClick={() => navigate("/student")}
              style={{
                marginTop: "20px",
                padding: "12px 24px",
                background: "#667eea",
                color: "white",
                border: "none",
                borderRadius: "8px",
                cursor: "pointer",
                fontSize: "16px",
              }}
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }

  const scorePercentage = attempt.score || attempt.auto_score || 0
  const passingScore = exam.passing_score || 40
  const isPassed = scorePercentage >= passingScore

  return (
    <div className="results-page">
      <div className="results-header">
        <h1>Exam Results</h1>
        <button onClick={() => navigate("/student")} className="back-btn">
          Back to Dashboard
        </button>
      </div>

      <div className="results-container">
        {/* Score Card */}
        <div className={`score-card ${isPassed ? "passed" : "failed"}`}>
          <div className="score-display">
            <div className="score-number">{scorePercentage}%</div>
            <div className="score-label">{isPassed ? "PASSED" : "FAILED"}</div>
          </div>
          <div className="score-details">
            <h2>{exam.title}</h2>
            <div className="score-info">
              <span>
                <strong>Score:</strong> {attempt.earned_points || 0} / {attempt.total_points || 0} points
              </span>
              <span>
                <strong>Passing Score:</strong> {passingScore}%
              </span>
              <span>
                <strong>Status:</strong> {isPassed ? "Passed" : "Failed"}
              </span>
            </div>
          </div>
        </div>

        {/* Questions Review */}
        <div className="review-section">
          <h3>Question Review</h3>
          <div className="questions-review">
            {questions.map((question, idx) => {
              const isAnswered = question.studentAnswer !== null
              const isCorrect =
                question.question_type === "mcq"
                  ? question.options.some((opt) => opt.id === question.studentAnswer && opt.is_correct)
                  : false

              return (
                <div key={question.id} className="review-question">
                  <div className="review-header">
                    <h4>
                      Question {idx + 1} ({question.question_type.toUpperCase()})
                      <span className={`status-badge ${isAnswered ? "answered" : "not-answered"}`}>
                        {isAnswered ? "Answered" : "Not Answered"}
                      </span>
                      {question.question_type === "mcq" && isAnswered && (
                        <span className={`correct-badge ${isCorrect ? "correct" : "incorrect"}`}>
                          {isCorrect ? "Correct" : "Incorrect"}
                        </span>
                      )}
                    </h4>
                    <span className="points-badge">{question.points} points</span>
                  </div>

                  <p className="question-text">{question.question_text}</p>

                  {question.question_type === "mcq" && (
                    <div className="mcq-review">
                      {question.options.map((option) => {
                        const isSelected = option.id === question.studentAnswer
                        const isCorrectOption = option.is_correct

                        return (
                          <div
                            key={option.id}
                            className={`mcq-option ${isSelected ? "selected" : ""} ${
                              isCorrectOption ? "correct" : isSelected ? "incorrect" : ""
                            }`}
                          >
                            <input type="radio" disabled checked={isSelected} />
                            <span>{option.option_text}</span>
                            {isCorrectOption && <span className="correct-mark">✓</span>}
                            {isSelected && !isCorrectOption && <span className="incorrect-mark">✗</span>}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {question.question_type === "descriptive" && (
                    <div className="answer-review">
                      <p className="answer-label">Your Answer:</p>
                      <div className="answer-box">{question.studentAnswer || "No answer provided"}</div>
                      <p className="answer-note">Awaiting manual evaluation by instructor</p>
                    </div>
                  )}

                  {question.question_type === "coding" && (
                    <div className="answer-review">
                      <p className="answer-label">Your Code:</p>
                      <pre className="code-box">{question.studentAnswer || "No code submitted"}</pre>
                      <p className="answer-note">Awaiting evaluation by instructor</p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ResultsPage
