'use client';

import { useState } from "react"
import axios from "axios"
import "./AnswerEvaluator.css"

const AnswerEvaluator = ({ examAttemptId, questions, answers, onSubmit }) => {
  const [evaluations, setEvaluations] = useState({})
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [filterType, setFilterType] = useState("all")

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  // Get non-MCQ questions that need evaluation
  const evaluationQuestions = questions.filter(
    (q) => q.question_type === "coding" || q.question_type === "descriptive"
  )

  const filteredQuestions =
    filterType === "all"
      ? evaluationQuestions
      : evaluationQuestions.filter((q) => {
          const evaluation = evaluations[q.id]
          if (filterType === "evaluated") return evaluation?.points !== undefined
          if (filterType === "unevaluated") return evaluation?.points === undefined
          return true
        })

  const currentQuestion = filteredQuestions[currentQuestionIndex]
  const currentEvaluation = currentQuestion ? evaluations[currentQuestion.id] || {} : {}

  const handleScoreChange = (questionId, points) => {
    setEvaluations((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], points: Math.max(0, points) },
    }))
  }

  const handleFeedbackChange = (questionId, feedback) => {
    setEvaluations((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], feedback },
    }))
  }

  const handleStatusChange = (questionId, status) => {
    setEvaluations((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], status },
    }))
  }

  const handleSubmitEvaluations = async () => {
    if (!window.confirm("Submit all evaluations? This action cannot be undone.")) return

    setSubmitting(true)
    try {
      const evaluationData = Object.entries(evaluations).map(([questionId, evaluation]) => ({
        question_id: questionId,
        exam_attempt_id: examAttemptId,
        points_awarded: evaluation.points || 0,
        feedback: evaluation.feedback || "",
        status: evaluation.status || "evaluated",
      }))

      await axios.post(`${API_URL}/api/admin/evaluations/submit`, evaluationData, {
        headers: { Authorization: `Bearer ${token}` },
      })

      alert("Evaluations submitted successfully!")
      if (onSubmit) onSubmit(evaluationData)
    } catch (error) {
      console.error("[v0] Error submitting evaluations:", error)
      alert(`Error: ${error.response?.data?.error || error.message}`)
    } finally {
      setSubmitting(false)
    }
  }

  if (evaluationQuestions.length === 0) {
    return (
      <div className="no-evaluation-needed">
        <p>✓ All questions in this exam are MCQs and have been auto-graded.</p>
      </div>
    )
  }

  if (!currentQuestion) {
    return (
      <div className="evaluator-empty">
        <p>No questions match the selected filter</p>
      </div>
    )
  }

  const evaluated = Object.keys(evaluations).filter((id) => evaluations[id].points !== undefined).length
  const total = evaluationQuestions.length

  return (
    <div className="answer-evaluator">
      <div className="evaluator-header">
        <h3>📋 Answer Evaluation Dashboard</h3>
        <div className="eval-stats">
          <span className="stat-badge">
            Evaluated: <strong>{evaluated}/{total}</strong>
          </span>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="filter-select">
            <option value="all">All Questions</option>
            <option value="evaluated">Evaluated Only</option>
            <option value="unevaluated">Unevaluated Only</option>
          </select>
        </div>
      </div>

      <div className="evaluator-content">
        {/* Question Navigation */}
        <div className="evaluator-sidebar">
          <h4>Questions to Evaluate</h4>
          <div className="question-list">
            {filteredQuestions.map((q, idx) => {
              const evaluation = evaluations[q.id]
              const isEvaluated = evaluation?.points !== undefined
              return (
                <button
                  key={q.id}
                  className={`question-nav-btn ${idx === currentQuestionIndex ? "active" : ""} ${
                    isEvaluated ? "evaluated" : "unevaluated"
                  }`}
                  onClick={() => setCurrentQuestionIndex(idx)}
                >
                  <span className="q-number">{idx + 1}</span>
                  <span className="q-type">{q.question_type}</span>
                  {isEvaluated && <span className="eval-check">✓</span>}
                </button>
              )
            })}
          </div>
        </div>

        {/* Question & Answer Display */}
        <div className="evaluator-main">
          <div className="question-display">
            <div className="q-header">
              <h4>Question {evaluationQuestions.indexOf(currentQuestion) + 1}</h4>
              <span className={`q-type-badge ${currentQuestion.question_type}`}>
                {currentQuestion.question_type.toUpperCase()}
              </span>
            </div>

            <div className="q-content">
              <p className="q-text">{currentQuestion.question_text}</p>
              {currentQuestion.max_points && (
                <p className="q-max-points">Maximum Points: {currentQuestion.max_points}</p>
              )}
            </div>
          </div>

          {/* Student Answer */}
          <div className="student-answer">
            <h5>Student's Answer</h5>
            <div className="answer-box">
              <pre className="answer-text">{answers[currentQuestion.id] || "(No answer provided)"}</pre>
            </div>
          </div>

          {/* Evaluation Form */}
          <div className="evaluation-form">
            <h5>Evaluation</h5>

            <div className="form-group">
              <label>Points Awarded</label>
              <div className="points-input-group">
                <input
                  type="number"
                  min="0"
                  max={currentQuestion.max_points || 10}
                  value={currentEvaluation.points !== undefined ? currentEvaluation.points : ""}
                  onChange={(e) =>
                    handleScoreChange(currentQuestion.id, parseInt(e.target.value) || 0)
                  }
                  placeholder="0"
                  className="points-input"
                />
                <span className="max-points">/ {currentQuestion.max_points || 10}</span>
              </div>
            </div>

            <div className="form-group">
              <label>Status</label>
              <select
                value={currentEvaluation.status || "pending"}
                onChange={(e) => handleStatusChange(currentQuestion.id, e.target.value)}
                className="status-select"
              >
                <option value="pending">Pending Review</option>
                <option value="evaluated">Evaluated</option>
                <option value="flagged">Flagged for Re-evaluation</option>
              </select>
            </div>

            <div className="form-group">
              <label>Feedback (Optional)</label>
              <textarea
                value={currentEvaluation.feedback || ""}
                onChange={(e) => handleFeedbackChange(currentQuestion.id, e.target.value)}
                placeholder="Provide constructive feedback for the student..."
                className="feedback-textarea"
                rows="5"
              />
            </div>
          </div>

          {/* Navigation Buttons */}
          <div className="evaluator-actions">
            <button
              onClick={() =>
                setCurrentQuestionIndex(
                  Math.max(0, currentQuestionIndex - 1)
                )
              }
              disabled={currentQuestionIndex === 0}
              className="nav-btn prev"
            >
              ← Previous
            </button>

            <div className="action-spacer"></div>

            <button
              onClick={() =>
                setCurrentQuestionIndex(
                  Math.min(
                    filteredQuestions.length - 1,
                    currentQuestionIndex + 1
                  )
                )
              }
              disabled={currentQuestionIndex === filteredQuestions.length - 1}
              className="nav-btn next"
            >
              Next →
            </button>

            <button
              onClick={handleSubmitEvaluations}
              disabled={evaluated !== total || submitting}
              className={`submit-btn ${submitting ? "submitting" : ""}`}
            >
              {submitting ? "Submitting..." : `Submit All Evaluations (${evaluated}/${total})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AnswerEvaluator
