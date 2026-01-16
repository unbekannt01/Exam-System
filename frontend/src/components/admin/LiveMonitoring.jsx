/* eslint-disable react-hooks/exhaustive-deps */
"use client"

import { useState, useEffect, useCallback } from "react"
import axios from "axios"
import "./AdminComponents.css"

function LiveMonitoring() {
  const [exams, setExams] = useState([])
  const [selectedExam, setSelectedExam] = useState(null)
  const [attempts, setAttempts] = useState([])
  const [monitoringAttempt, setMonitoringAttempt] = useState(null)
  const [violations, setViolations] = useState([])
  const [cameraStreams, setCameraStreams] = useState([])
  const [currentCamera, setCurrentCamera] = useState(null)
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  useEffect(() => {
    fetchExams()
  }, [])

  const fetchExams = async () => {
    try {
      const user = JSON.parse(localStorage.getItem("user"))
      const response = await axios.get(`${API_URL}/api/exams/admin/${user.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setExams(response.data)
    } catch (err) {
      console.log("[v0] Failed to fetch exams:", err)
    }
  }

  const fetchAttempts = async (examId) => {
    try {
      const response = await axios.get(`${API_URL}/api/admin/exam/${examId}/attempts`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setAttempts(response.data)
    } catch (err) {
      console.log("[v0] Failed to fetch attempts:", err)
    }
  }

  const fetchCameraStreams = useCallback(
    async (attemptId) => {
      try {
        const response = await axios.get(`${API_URL}/api/admin/exam/attempt/${attemptId}/stream?limit=20`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        setCameraStreams(response.data)
        if (response.data.length > 0 && !currentCamera) {
          setCurrentCamera(response.data[0])
        }
      } catch (error) {
        console.error("[v0] Error fetching camera streams:", error)
      }
    },
    [API_URL, token, currentCamera],
  )

  const fetchViolations = useCallback(
    async (attemptId) => {
      try {
        const response = await axios.get(`${API_URL}/api/admin/exam-attempt/${attemptId}/violations`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        setViolations(response.data)
      } catch (error) {
        console.error("[v0] Error fetching violations:", error)
      }
    },
    [API_URL, token],
  )

  const startMonitoring = async (attempt) => {
    setMonitoringAttempt(attempt)
    setCurrentCamera(null)
    await fetchCameraStreams(attempt.id)
    await fetchViolations(attempt.id)
  }

  const stopMonitoring = () => {
    setMonitoringAttempt(null)
    setCameraStreams([])
    setCurrentCamera(null)
    setViolations([])
  }

  // Poll for updates when monitoring
  useEffect(() => {
    if (!monitoringAttempt) return

    const interval = setInterval(() => {
      fetchCameraStreams(monitoringAttempt.id)
      fetchViolations(monitoringAttempt.id)
    }, 3000)

    return () => clearInterval(interval)
  }, [monitoringAttempt, fetchCameraStreams, fetchViolations])

  return (
    <div className="live-monitoring">
      <div className="section-header">
        <h2>Live Monitoring</h2>
      </div>

      <div className="monitoring-container">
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
          <div className="attempts-section">
            <h3>Active Attempts</h3>
            <div className="attempts-list">
              {attempts.filter((a) => a.status === "in_progress").length === 0 ? (
                <p style={{ color: "#999", padding: "20px", textAlign: "center" }}>
                  No students currently taking this exam
                </p>
              ) : (
                attempts
                  .filter((a) => a.status === "in_progress")
                  .map((attempt) => (
                    <div key={attempt.id} className="attempt-card">
                      <div className="attempt-info">
                        <h4>{attempt.student?.name || attempt.name}</h4>
                        <p>{attempt.student?.email || attempt.email}</p>
                      </div>
                      {monitoringAttempt?.id === attempt.id ? (
                        <button onClick={stopMonitoring} className="monitor-btn active">
                          Stop
                        </button>
                      ) : (
                        <button onClick={() => startMonitoring(attempt)} className="monitor-btn">
                          Monitor
                        </button>
                      )}
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {monitoringAttempt && (
          <div className="monitoring-panel">
            <h3>Monitoring: {monitoringAttempt.student?.name || monitoringAttempt.name}</h3>
            <div className="monitoring-grid">
              <div className="live-feed">
                <h4>Live Camera Feed</h4>
                <div className="screen-display">
                  {currentCamera?.stream_data ? (
                    <img
                      src={currentCamera.stream_data || "/placeholder.svg"}
                      alt="Student camera"
                      className="screen-image"
                      style={{ maxWidth: "100%", maxHeight: "400px", objectFit: "contain", borderRadius: "8px" }}
                    />
                  ) : (
                    <div className="screen-placeholder">
                      <p>Waiting for camera feed...</p>
                      <p style={{ fontSize: "12px", color: "#999" }}>Frames will appear once student starts exam</p>
                    </div>
                  )}
                </div>
                {currentCamera && (
                  <p style={{ fontSize: "12px", color: "#666", marginTop: "10px" }}>
                    Last update: {new Date(currentCamera.created_at).toLocaleTimeString()}
                  </p>
                )}
              </div>
              <div className="camera-feed">
                <h4>Camera History ({cameraStreams.length} frames)</h4>
                <div
                  className="camera-display"
                  style={{ display: "flex", flexWrap: "wrap", gap: "8px", maxHeight: "300px", overflowY: "auto" }}
                >
                  {cameraStreams.length > 0 ? (
                    cameraStreams.slice(0, 12).map((stream, idx) => (
                      <div
                        key={stream.id}
                        onClick={() => setCurrentCamera(stream)}
                        style={{
                          cursor: "pointer",
                          border: currentCamera?.id === stream.id ? "2px solid #667eea" : "2px solid #ddd",
                          borderRadius: "6px",
                          overflow: "hidden",
                          width: "80px",
                          height: "60px",
                        }}
                      >
                        <img
                          src={stream.stream_data || "/placeholder.svg"}
                          alt={`Frame ${idx + 1}`}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      </div>
                    ))
                  ) : (
                    <div className="camera-placeholder">No camera frames yet</div>
                  )}
                </div>
              </div>
              <div className="violations-panel">
                <h4>Violations ({violations.length})</h4>
                <div className="violations-list" style={{ maxHeight: "200px", overflowY: "auto" }}>
                  {violations.length === 0 ? (
                    <div className="no-violations" style={{ color: "#10b981", textAlign: "center", padding: "20px" }}>
                      No violations detected
                    </div>
                  ) : (
                    violations.map((v, idx) => (
                      <div
                        key={idx}
                        className="violation-item"
                        style={{
                          background: "#fff5f5",
                          padding: "10px",
                          borderRadius: "6px",
                          marginBottom: "8px",
                          borderLeft: "3px solid #ef4444",
                        }}
                      >
                        <span className="violation-type" style={{ fontWeight: "600", textTransform: "uppercase" }}>
                          {(v.violation_type || "Unknown").replace(/_/g, " ")}
                        </span>
                        <time style={{ display: "block", fontSize: "11px", color: "#999", marginTop: "4px" }}>
                          {new Date(v.created_at).toLocaleTimeString()}
                        </time>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default LiveMonitoring
