"use client"

import { useEffect } from "react"
import "./ExamSuccessModal.css"

const ExamSuccessModal = ({ exam, results, onDashboard }) => {
  useEffect(() => {
    const exitFullscreen = async () => {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen()
          console.log("[v0] Exited fullscreen mode")
        } else if (document.mozFullScreenElement) {
          await document.mozCancelFullScreen()
        } else if (document.webkitFullscreenElement) {
          await document.webkitExitFullscreen()
        } else if (document.msFullscreenElement) {
          await document.msExitFullscreen()
        }
      } catch (err) {
        console.log("[v0] Could not exit fullscreen:", err)
      }
    }

    exitFullscreen()

    // Remove camera elements
    document.getElementById("student-camera-preview")?.remove()
    document.getElementById("camera-label")?.remove()

    // Auto redirect after 5 seconds
    const timer = setTimeout(() => {
      onDashboard()
    }, 5000)

    return () => clearTimeout(timer)
  }, [onDashboard])

  const totalQuestions = results?.total || 0
  const score = results?.score || 0
  const percentage = totalQuestions > 0 ? ((score / totalQuestions) * 100).toFixed(1) : 0
  const passed = percentage >= (results?.passingScore || 50)

  return (
    <div className="success-modal-overlay">
      <div className="success-modal">
        <div className="success-animation">
          <div className="success-checkmark">✓</div>
        </div>

        <h1 className="success-title">Exam Submitted Successfully!</h1>

        <div className="success-message">
          <p>Your exam responses have been recorded and submitted to the system.</p>
          <p>Thank you for your participation!</p>
        </div>

        <div className="results-cards">
          <div className="result-card score-card">
            <div className="card-icon">📊</div>
            <div className="card-content">
              <div className="card-label">Questions Answered</div>
              <div className="card-value">
                {score} / {totalQuestions}
              </div>
            </div>
          </div>

          <div className="result-card percentage-card">
            <div className="card-icon">📈</div>
            <div className="card-content">
              <div className="card-label">Completion</div>
              <div className="card-value">{percentage}%</div>
            </div>
          </div>

          <div className="result-card status-card">
            <div className="card-icon">{passed ? "✅" : "📝"}</div>
            <div className="card-content">
              <div className="card-label">Status</div>
              <div className="card-value">Submitted</div>
            </div>
          </div>
        </div>

        <p style={{ color: "#666", marginTop: "20px", fontSize: "14px" }}>Redirecting to dashboard in 5 seconds...</p>

        <button className="dashboard-btn" onClick={onDashboard}>
          Go to Dashboard
        </button>
      </div>
    </div>
  )
}

export default ExamSuccessModal
