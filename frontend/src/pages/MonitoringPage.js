/* eslint-disable no-unused-vars */
"use client"

import { useState, useEffect, useCallback } from "react"
import axios from "axios"
import "./Monitoring.css"

function MonitoringPage({ user, onLogout }) {
  const [activeAttempts, setActiveAttempts] = useState([])
  const [selectedAttempt, setSelectedAttempt] = useState(null)
  const [attemptDetails, setAttemptDetails] = useState(null)
  const [cameraStreams, setCameraStreams] = useState([])
  const [screenCaptures, setScreenCaptures] = useState([])
  const [violations, setViolations] = useState([])
  const [currentCamera, setCurrentCamera] = useState(null)
  const [currentScreen, setCurrentScreen] = useState(null)
  const [loading, setLoading] = useState(false)
  const [mobileLink, setMobileLink] = useState(null)
  const [showMobileModal, setShowMobileModal] = useState(false)

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  const fetchActiveAttempts = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/monitoring/active-attempts`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setActiveAttempts(response.data)
    } catch (error) {
      console.error("[v0] Error fetching active attempts:", error)
    }
  }, [API_URL, token])

  useEffect(() => {
    fetchActiveAttempts()
    // Auto-refresh every 3 seconds
    const interval = setInterval(fetchActiveAttempts, 3000)
    return () => clearInterval(interval)
  }, [fetchActiveAttempts])

  const fetchCameraStreams = useCallback(
    async (attemptId) => {
      try {
        const response = await axios.get(`${API_URL}/api/admin/exam/attempt/${attemptId}/stream?limit=20`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        setCameraStreams(response.data)
        if (response.data.length > 0) {
          setCurrentCamera(response.data[0])
        }
      } catch (error) {
        console.error("[v0] Error fetching camera streams:", error)
      }
    },
    [API_URL, token],
  )

  const fetchScreenCaptures = useCallback(
    async (attemptId) => {
      try {
        const response = await axios.get(`${API_URL}/api/admin/exam-attempt/${attemptId}/captures`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        setScreenCaptures(response.data)
        if (response.data.length > 0) {
          setCurrentScreen(response.data[response.data.length - 1])
        }
      } catch (error) {
        console.error("[v0] Error fetching screen captures:", error)
      }
    },
    [API_URL, token],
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

  const fetchAttemptDetails = useCallback(
    async (attemptId) => {
      setLoading(true)
      try {
        // Fetch attempt details from active attempts
        const attempt = activeAttempts.find((a) => a.id === attemptId)
        if (attempt) {
          setAttemptDetails(attempt)
        }

        // Fetch all related data
        await Promise.all([fetchCameraStreams(attemptId), fetchScreenCaptures(attemptId), fetchViolations(attemptId)])
      } catch (error) {
        console.error("[v0] Error fetching attempt details:", error)
      } finally {
        setLoading(false)
      }
    },
    [activeAttempts, fetchCameraStreams, fetchScreenCaptures, fetchViolations],
  )

  useEffect(() => {
    if (!selectedAttempt) return

    fetchAttemptDetails(selectedAttempt)
    const interval = setInterval(() => {
      fetchCameraStreams(selectedAttempt)
      fetchScreenCaptures(selectedAttempt)
      fetchViolations(selectedAttempt)
    }, 3000)

    return () => clearInterval(interval)
  }, [selectedAttempt, fetchAttemptDetails, fetchCameraStreams, fetchScreenCaptures, fetchViolations])

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
  }

  const getTimeElapsed = (startTime) => {
    const elapsed = Math.floor((new Date() - new Date(startTime)) / 1000)
    return formatTime(elapsed)
  }

  const getViolationColor = (type) => {
    const colors = {
      tab_switch: "#ff9800",
      fullscreen_exit: "#d32f2f",
      copy_paste: "#f57c00",
      devtools: "#c62828",
      multiple_tabs: "#e64a19",
    }
    return colors[type] || "#999"
  }

  const generateMobileLink = (attemptId) => {
    const baseUrl = window.location.origin
    const link = `${baseUrl}/mobile-monitor/${attemptId}?token=${token}`
    setMobileLink(link)
    setShowMobileModal(true)
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
    alert("Link copied to clipboard!")
  }

  return (
    <div className="monitoring-page">
      <div className="monitoring-header">
        <h1>Live Exam Monitoring</h1>
        <div className="header-right">
          <span className="user-info">{user?.name}</span>
          <button onClick={onLogout} className="logout-btn">
            Logout
          </button>
        </div>
      </div>

      <div className="monitoring-content">
        {/* Active Students List */}
        <div className="students-panel">
          <div className="panel-header">
            <h2>Active Students ({activeAttempts.length})</h2>
            <button onClick={fetchActiveAttempts} className="refresh-btn">
              Refresh
            </button>
          </div>

          <div className="students-list">
            {activeAttempts.length === 0 ? (
              <div className="empty-state">
                <p>No students currently taking exams</p>
              </div>
            ) : (
              activeAttempts.map((attempt) => (
                <div
                  key={attempt.id}
                  className={`student-card ${selectedAttempt === attempt.id ? "active" : ""}`}
                  onClick={() => setSelectedAttempt(attempt.id)}
                >
                  <div className="student-card-header">
                    <div className="student-avatar">{attempt.name?.charAt(0)?.toUpperCase() || "S"}</div>
                    <div className="student-info">
                      <h4>{attempt.name}</h4>
                      <p className="exam-title">{attempt.exam_title}</p>
                      <p className="student-email">{attempt.email}</p>
                    </div>
                  </div>
                  <div className="student-stats">
                    <span className="stat-badge warning">
                      <span className="icon">C</span>
                      {attempt.screenshot_count || 0} captures
                    </span>
                    {(attempt.violation_count || 0) > 0 && (
                      <span className="stat-badge danger">
                        <span className="icon">!</span>
                        {attempt.violation_count} violations
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Monitoring View */}
        <div className="monitoring-panel">
          {selectedAttempt && attemptDetails ? (
            <>
              <div className="monitoring-header-bar">
                <div className="student-details">
                  <h3>{attemptDetails.name}</h3>
                  <p>{attemptDetails.exam_title}</p>
                </div>
                <div className="monitoring-stats">
                  <div className="stat">
                    <span className="label">Time Elapsed</span>
                    <span className="value">
                      {getTimeElapsed(attemptDetails.start_time || attemptDetails.started_at)}
                    </span>
                  </div>
                  <div className="stat">
                    <span className="label">Violations</span>
                    <span className="value violation-count">{violations.length}</span>
                  </div>
                  <div className="stat">
                    <span className="label">Camera Frames</span>
                    <span className="value">{cameraStreams.length}</span>
                  </div>
                  <button
                    onClick={() => generateMobileLink(selectedAttempt)}
                    style={{
                      background: "#10b981",
                      color: "white",
                      border: "none",
                      padding: "8px 16px",
                      borderRadius: "6px",
                      cursor: "pointer",
                      fontSize: "12px",
                      fontWeight: "600",
                    }}
                  >
                    Mobile View
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="loading-state">
                  <div className="spinner"></div>
                  <p>Loading monitoring data...</p>
                </div>
              ) : (
                <div className="monitoring-grid">
                  {/* Camera Feed Display */}
                  <div className="screen-display">
                    <div className="screen-header">
                      <h4>Live Camera Feed</h4>
                      {currentCamera && (
                        <span className="capture-time">
                          Updated: {new Date(currentCamera.created_at).toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                    <div className="screen-viewer">
                      {currentCamera?.stream_data ? (
                        <img
                          src={currentCamera.stream_data || "/placeholder.svg"}
                          alt="Student Camera"
                          className="screen-image"
                          style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
                        />
                      ) : (
                        <div className="no-screen">
                          <p>Waiting for camera feed...</p>
                          <p style={{ fontSize: "12px", color: "#999", marginTop: "10px" }}>
                            Camera frames will appear here once the student starts the exam
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Camera Timeline */}
                  <div className="screenshots-timeline">
                    <div className="timeline-header">
                      <h4>Camera History ({cameraStreams.length})</h4>
                    </div>
                    <div className="timeline-list">
                      {cameraStreams.length === 0 ? (
                        <p style={{ padding: "20px", textAlign: "center", color: "#999" }}>
                          No camera frames captured yet
                        </p>
                      ) : (
                        cameraStreams.slice(0, 10).map((stream, idx) => (
                          <div
                            key={stream.id}
                            className={`timeline-item ${currentCamera?.id === stream.id ? "active" : ""}`}
                            onClick={() => setCurrentCamera(stream)}
                          >
                            <div className="timeline-time">{new Date(stream.created_at).toLocaleTimeString()}</div>
                            <div className="timeline-thumbnail">
                              <img
                                src={stream.stream_data || "/placeholder.svg"}
                                alt={`Frame ${idx + 1}`}
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Violations Log */}
                  <div className="violations-panel">
                    <div className="violations-header">
                      <h4>Violation Log ({violations.length})</h4>
                    </div>
                    <div className="violations-list">
                      {violations.length === 0 ? (
                        <div className="no-violations">
                          <span className="success-icon">OK</span>
                          <p>No violations detected</p>
                        </div>
                      ) : (
                        violations.map((violation, idx) => (
                          <div key={idx} className="violation-item">
                            <div
                              className="violation-indicator"
                              style={{ backgroundColor: getViolationColor(violation.violation_type) }}
                            ></div>
                            <div className="violation-content">
                              <span className="violation-type">
                                {(violation.violation_type || "").replace(/_/g, " ").toUpperCase()}
                              </span>
                              {violation.description && <p className="violation-desc">{violation.description}</p>}
                              <span className="violation-time">
                                {new Date(violation.created_at).toLocaleTimeString()}
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="empty-monitoring">
              <p>Select a student to monitor their exam activity</p>
            </div>
          )}
        </div>
      </div>

      {showMobileModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            zIndex: 9999,
          }}
        >
          <div
            style={{
              background: "white",
              padding: "30px",
              borderRadius: "12px",
              maxWidth: "500px",
              width: "90%",
              textAlign: "center",
            }}
          >
            <h3 style={{ marginBottom: "20px", color: "#333" }}>Mobile Monitoring Link</h3>
            <p style={{ color: "#666", marginBottom: "20px", fontSize: "14px" }}>
              Open this link on your mobile device to monitor this student:
            </p>
            <div
              style={{
                background: "#f5f5f5",
                padding: "15px",
                borderRadius: "8px",
                wordBreak: "break-all",
                fontSize: "12px",
                marginBottom: "20px",
              }}
            >
              {mobileLink}
            </div>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
              <button
                onClick={() => copyToClipboard(mobileLink)}
                style={{
                  background: "#667eea",
                  color: "white",
                  border: "none",
                  padding: "10px 20px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: "600",
                }}
              >
                Copy Link
              </button>
              <button
                onClick={() => setShowMobileModal(false)}
                style={{
                  background: "#6c757d",
                  color: "white",
                  border: "none",
                  padding: "10px 20px",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: "600",
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MonitoringPage
