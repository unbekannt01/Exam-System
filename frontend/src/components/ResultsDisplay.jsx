/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable no-unused-vars */
'use client';

import { useEffect, useState } from "react"
import axios from "axios"
import "./ResultsDisplay.css"

const ResultsDisplay = ({ attempt, exam, questions }) => {
  const [evaluations, setEvaluations] = useState({})
  const [resultType, setResultType] = useState("all")
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  useEffect(() => {
    if (attempt) {
      fetchEvaluations()
    }
  }, [attempt])

  const fetchEvaluations = async () => {
    try {
      const response = await axios.get(
        `${API_URL}/api/evaluations/attempt/${attempt.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      const evals = {}
      response.data.evaluations?.forEach((e) => {
        evals[e.question_id] = e
      })
      setEvaluations(evals)
    } catch (error) {
      console.error("[v0] Error fetching evaluations:", error)
    }
  }

  // Check if results have subjective questions waiting for evaluation
  const hasSubjective = questions.some((q) => 
    q.question_type === "coding" || q.question_type === "descriptive"
  )
  
  const allEvaluated = questions
    .filter((q) => q.question_type !== "mcq")
    .every((q) => evaluations[q.id])

  // Calculate scores
  const calculateMCQScore = () => {
    return questions
      .filter((q) => q.question_type === "mcq")
      .reduce((total, q) => {
        const correct = attempt.answers?.[q.id] === q.correct_option
        return total + (correct ? (q.points || 1) : 0)
      }, 0)
  }

  const calculateSubjectiveScore = () => {
    return questions
      .filter((q) => q.question_type !== "mcq")
      .reduce((total, q) => {
        const evaluation = evaluations[q.id]
        return total + (evaluation?.points_awarded || 0)
      }, 0)
  }

  const mcqScore = calculateMCQScore()
  const subjectiveScore = calculateSubjectiveScore()
  const totalScore = mcqScore + subjectiveScore
  const maxScore = questions.reduce((sum, q) => sum + (q.points || 1), 0)
  const percentage = (totalScore / maxScore) * 100

  // Group questions by type
  const mcqQuestions = questions.filter((q) => q.question_type === "mcq")
  const subjectiveQuestions = questions.filter((q) => q.question_type !== "mcq")

  return (
    <div className="results-display">
      {/* Pending Evaluation Notice */}
      {hasSubjective && !allEvaluated && (
        <div className="pending-notice">
          <div className="pending-icon">⏳</div>
          <h3>Results Pending Review</h3>
          <p>
            Your exam contains subjective questions that are being reviewed by our
            evaluation team. Your final results will be available within 3-5 business days.
          </p>
          <div className="pending-details">
            <span className="pending-badge">
              {subjectiveQuestions.filter((q) => !evaluations[q.id]).length} questions under review
            </span>
          </div>
        </div>
      )}

      {/* Score Summary */}
      <div className="score-summary-card">
        <div className="score-main">
          <div className="score-circle">
            <div className="score-number">{percentage.toFixed(1)}%</div>
            <div className="score-label">Overall</div>
          </div>
          <div className="score-breakdown">
            <div className="score-item">
              <span className="score-label">Total Score</span>
              <span className="score-value">{totalScore.toFixed(1)} / {maxScore}</span>
            </div>
            {mcqQuestions.length > 0 && (
              <div className="score-item">
                <span className="score-label">Multiple Choice</span>
                <span className="score-value">{mcqScore} / {mcqQuestions.reduce((sum, q) => sum + (q.points || 1), 0)}</span>
              </div>
            )}
            {subjectiveQuestions.length > 0 && (
              <div className="score-item">
                <span className="score-label">Subjective {!allEvaluated ? "(Pending)" : ""}</span>
                <span className="score-value">{subjectiveScore} / {subjectiveQuestions.reduce((sum, q) => sum + (q.points || 1), 0)}</span>
              </div>
            )}
          </div>
        </div>
        <div className={`result-status ${percentage >= 60 ? "passed" : "failed"}`}>
          {percentage >= 60 ? "✓ Passed" : "✗ Failed"}
        </div>
      </div>

      {/* Question Results */}
      <div className="results-section">
        <h3>Question-wise Review</h3>

        {mcqQuestions.length > 0 && (
          <div className="question-type-section">
            <h4>Multiple Choice Questions ({mcqQuestions.length})</h4>
            <div className="questions-list">
              {mcqQuestions.map((q, idx) => {
                const correct = attempt.answers?.[q.id] === q.correct_option
                return (
                  <div key={q.id} className={`question-result ${correct ? "correct" : "incorrect"}`}>
                    <div className="question-header">
                      <span className="question-number">Q{idx + 1}</span>
                      <span className={`result-badge ${correct ? "correct" : "incorrect"}`}>
                        {correct ? "✓ Correct" : "✗ Incorrect"}
                      </span>
                      {correct && <span className="points-earned">+{q.points || 1} pts</span>}
                    </div>
                    {!correct && (
                      <div className="answer-comparison">
                        <div className="your-answer">
                          <strong>Your Answer:</strong>
                          <p>{attempt.answers?.[q.id] || "Not answered"}</p>
                        </div>
                        <div className="correct-answer">
                          <strong>Correct Answer:</strong>
                          <p>{q.correct_option}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {subjectiveQuestions.length > 0 && (
          <div className="question-type-section">
            <h4>Subjective Questions ({subjectiveQuestions.length})</h4>
            <div className="questions-list">
              {subjectiveQuestions.map((q, idx) => {
                const evaluation = evaluations[q.id]
                return (
                  <div key={q.id} className={`question-result ${evaluation ? "evaluated" : "pending"}`}>
                    <div className="question-header">
                      <span className="question-number">Q{mcqQuestions.length + idx + 1}</span>
                      <span className="question-type-label">{q.question_type}</span>
                      {evaluation ? (
                        <span className={`result-badge evaluated`}>✓ Evaluated</span>
                      ) : (
                        <span className={`result-badge pending`}>⏳ Pending</span>
                      )}
                    </div>

                    {evaluation && (
                      <div className="evaluation-details">
                        <div className="eval-score">
                          <strong>Score:</strong>
                          <span className="score">{evaluation.points_awarded} / {q.points || 10}</span>
                        </div>
                        {evaluation.feedback && (
                          <div className="eval-feedback">
                            <strong>Feedback:</strong>
                            <p>{evaluation.feedback}</p>
                          </div>
                        )}
                      </div>
                    )}

                    <details className="answer-detail">
                      <summary>View Your Answer</summary>
                      <div className="answer-box">
                        <pre>{attempt.answers?.[q.id] || "(No answer provided)"}</pre>
                      </div>
                    </details>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Timeline Info */}
      {hasSubjective && !allEvaluated && (
        <div className="timeline-info">
          <h4>Evaluation Timeline</h4>
          <div className="timeline-steps">
            <div className="timeline-step completed">
              <span className="step-number">1</span>
              <span className="step-label">Submitted</span>
            </div>
            <div className="timeline-step current">
              <span className="step-number">2</span>
              <span className="step-label">Under Review</span>
            </div>
            <div className="timeline-step">
              <span className="step-number">3</span>
              <span className="step-label">Results Released</span>
            </div>
          </div>
          <p className="timeline-note">
            Your results will be released within 3-5 business days after all evaluations are completed.
          </p>
        </div>
      )}
    </div>
  )
}

export default ResultsDisplay
