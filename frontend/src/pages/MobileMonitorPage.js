/* eslint-disable no-unused-vars */
"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useParams, useSearchParams, useNavigate } from "react-router-dom"
import axios from "axios"
// import "../styles/MobileMonitor.css"

function MobileMonitorPage() {
  const { attemptId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  
  // State
  const [activeAttempts, setActiveAttempts] = useState([])
  const [selectedAttemptId, setSelectedAttemptId] = useState(attemptId || null)
  const [cameraStream, setCameraStream] = useState(null)
  const [screenCapture, setScreenCapture] = useState(null)
  const [attemptInfo, setAttemptInfo] = useState(null)
  const [violations, setViolations] = useState([])
  const [recordingUrl, setRecordingUrl] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(null)
  const [activeTab, setActiveTab] = useState("camera") // camera, screen, recording
  const [autoRefresh, setAutoRefresh] = useState(true)
  
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = searchParams.get("token") || localStorage.getItem("token")
  const refreshIntervalRef = useRef(null)

  // Fetch all active attempts for student selector
  const fetchActiveAttempts = useCallback(async () => {
    try {
      const res = await axios.get(`${API_URL}/api/monitoring/active-attempts`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setActiveAttempts(res.data || [])
    } catch (err) {
      console.error("[v0] Error fetching active attempts:", err)
    }
  }, [API_URL, token])

  // Fetch attempt info
  const fetchAttemptInfo = useCallback(async (attemptIdToUse) => {
    if (!attemptIdToUse) return
    try {
      const res = await axios.get(`${API_URL}/api/admin/exam-attempt/${attemptIdToUse}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setAttemptInfo(res.data)
    } catch (err) {
      console.error("[v0] Error fetching attempt info:", err)
    }
  }, [API_URL, token])

  // Fetch camera stream
  const fetchCameraStream = useCallback(async (attemptIdToUse) => {
    if (!attemptIdToUse) return
    try {
      const res = await axios.get(`${API_URL}/api/admin/exam/attempt/${attemptIdToUse}/stream?limit=1`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.data.length > 0) {
        setCameraStream(res.data[0])
      }
    } catch (err) {
      console.error("[v0] Error fetching camera stream:", err)
    }
  }, [API_URL, token])

  // Fetch screen capture
  const fetchScreenCapture = useCallback(async (attemptIdToUse) => {
    if (!attemptIdToUse) return
    try {
      const res = await axios.get(`${API_URL}/api/admin/exam-attempt/${attemptIdToUse}/captures?limit=1`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.data.length > 0) {
        setScreenCapture(res.data[res.data.length - 1])
      }
    } catch (err) {
      console.error("[v0] Error fetching screen capture:", err)
    }
  }, [API_URL, token])

  // Fetch violations
  const fetchViolations = useCallback(async (attemptIdToUse) => {
    if (!attemptIdToUse) return
    try {
      const res = await axios.get(`${API_URL}/api/admin/exam-attempt/${attemptIdToUse}/violations`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setViolations(res.data || [])
    } catch (err) {
      console.error("[v0] Error fetching violations:", err)
    }
  }, [API_URL, token])

  // Fetch live recording
  const fetchRecording = useCallback(async (attemptIdToUse) => {
    if (!attemptIdToUse) return
    try {
      const res = await axios.get(`${API_URL}/api/recordings/live-monitoring/${attemptIdToUse}`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: "blob",
      })
      const url = URL.createObjectURL(res.data)
      setRecordingUrl(url)
    } catch (err) {
      console.error("[v0] Error fetching recording:", err)
    }
  }, [API_URL, token])

  // Main data fetch
  const fetchData = useCallback(async () => {
    if (!selectedAttemptId) return
    try {
      await Promise.all([
        fetchAttemptInfo(selectedAttemptId),
        fetchCameraStream(selectedAttemptId),
        fetchScreenCapture(selectedAttemptId),
        fetchViolations(selectedAttemptId),
        fetchRecording(selectedAttemptId),
      ])
      setLastUpdate(new Date())
      setLoading(false)
    } catch (err) {
      console.error("[v0] Error in fetchData:", err)
      setError("Failed to load monitoring data")
      setLoading(false)
    }
  }, [selectedAttemptId, fetchAttemptInfo, fetchCameraStream, fetchScreenCapture, fetchViolations, fetchRecording])

  // Initial load
  useEffect(() => {
    if (!token) {
      setError("No authentication token found")
      setLoading(false)
      return
    }
    
    fetchActiveAttempts()
  }, [token, fetchActiveAttempts])

  // When selectedAttemptId changes, fetch data
  useEffect(() => {
    if (selectedAttemptId) {
      setLoading(true)
      fetchData()
    }
  }, [selectedAttemptId, fetchData])

  // Auto-refresh interval
  useEffect(() => {
    if (autoRefresh && selectedAttemptId) {
      refreshIntervalRef.current = setInterval(fetchData, 3000) // Refresh every 3 seconds
      return () => {
        if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current)
      }
    }
  }, [autoRefresh, selectedAttemptId, fetchData])

  if (error && !token) {
    return (
      <div className="monitor-error">
        <h2>Authentication Error</h2>
        <p>{error}</p>
        <button onClick={() => navigate("/login")}>Go to Login</button>
      </div>
    )
  }

  return (
    <div className="mobile-monitor-container">
      {/* Header with branding */}
      <div className="monitor-header">
        <div className="header-top">
          <h1>Live Monitor</h1>
          <button
            className="refresh-badge"
            onClick={() => setAutoRefresh(!autoRefresh)}
            title={autoRefresh ? "Auto-refresh enabled" : "Auto-refresh disabled"}
          >
            {autoRefresh ? "🔄 Auto" : "⏸ Manual"}
          </button>
        </div>
        {lastUpdate && (
          <p className="last-update">Last update: {lastUpdate.toLocaleTimeString()}</p>
        )}
      </div>

      {/* Student Selector */}
      <div className="student-selector-section">
        <label>Select Student</label>
        {activeAttempts.length === 0 ? (
          <div className="no-students">
            {loading ? "Loading students..." : "No active attempts"}
          </div>
        ) : (
          <select
            value={selectedAttemptId || ""}
            onChange={(e) => {
              setSelectedAttemptId(e.target.value)
              setLoading(true)
            }}
            className="student-select"
          >
            <option value="">-- Select a student --</option>
            {activeAttempts.map((attempt) => (
              <option key={attempt.id} value={attempt.id}>
                {attempt.student_name || attempt.student_email} ({attempt.exam_name})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Student Info */}
      {attemptInfo && (
        <div className="student-info-card">
          <div className="info-row">
            <span className="info-label">Student:</span>
            <span className="info-value">{attemptInfo.student_name}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Exam:</span>
            <span className="info-value">{attemptInfo.exam_name}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Time Remaining:</span>
            <span className="info-value">{attemptInfo.time_remaining || "N/A"}</span>
          </div>
          <div className="info-row">
            <span className="info-label">Questions:</span>
            <span className="info-value">
              {attemptInfo.current_question}/{attemptInfo.total_questions}
            </span>
          </div>
        </div>
      )}

      {selectedAttemptId && (
        <>
          {/* Tab Navigation */}
          <div className="tab-navigation">
            <button
              className={`tab-btn ${activeTab === "camera" ? "active" : ""}`}
              onClick={() => setActiveTab("camera")}
            >
              📷 Camera
            </button>
            <button
              className={`tab-btn ${activeTab === "screen" ? "active" : ""}`}
              onClick={() => setActiveTab("screen")}
            >
              🖥️ Screen
            </button>
            <button
              className={`tab-btn ${activeTab === "recording" ? "active" : ""}`}
              onClick={() => setActiveTab("recording")}
            >
              🎥 Recording
            </button>
          </div>

          {/* Camera Tab */}
          {activeTab === "camera" && (
            <div className="feed-container">
              <div className="feed-header">
                <span>Camera Feed</span>
                <span className={`status-badge ${cameraStream ? "live" : "offline"}`}>
                  {cameraStream ? "🔴 LIVE" : "⚫ OFFLINE"}
                </span>
              </div>
              <div className="feed-display">
                {cameraStream?.stream_data ? (
                  <img src={cameraStream.stream_data} alt="Student Camera" />
                ) : loading ? (
                  <div className="spinner"></div>
                ) : (
                  <p>Waiting for camera feed...</p>
                )}
              </div>
            </div>
          )}

          {/* Screen Tab */}
          {activeTab === "screen" && (
            <div className="feed-container">
              <div className="feed-header">
                <span>Screen Capture</span>
                <span className={`status-badge ${screenCapture ? "live" : "offline"}`}>
                  {screenCapture ? "🔴 CAPTURED" : "⚫ NONE"}
                </span>
              </div>
              <div className="feed-display">
                {screenCapture?.capture_data ? (
                  <img src={screenCapture.capture_data} alt="Screen Capture" />
                ) : loading ? (
                  <div className="spinner"></div>
                ) : (
                  <p>No screen captures yet...</p>
                )}
              </div>
            </div>
          )}

          {/* Recording Tab */}
          {activeTab === "recording" && (
            <div className="feed-container">
              <div className="feed-header">
                <span>Live Recording</span>
                <span className="status-badge live">🎥 VIDEO</span>
              </div>
              <div className="feed-display video-player">
                {recordingUrl ? (
                  <video controls autoPlay muted className="recording-video">
                    <source src={recordingUrl} type="video/mp4" />
                    Your browser does not support video playback
                  </video>
                ) : loading ? (
                  <div className="spinner"></div>
                ) : (
                  <p>Recording not available yet...</p>
                )}
              </div>
            </div>
          )}

          {/* Violations Section */}
          <div className="violations-section">
            <div className="violations-header">
              <span>Violations Detected</span>
              <span className={`violation-count ${violations.length > 0 ? "alert" : "safe"}`}>
                {violations.length}
              </span>
            </div>
            <div className="violations-list">
              {violations.length === 0 ? (
                <p className="no-violations">✓ No violations detected</p>
              ) : (
                violations.slice(0, 5).map((v, idx) => (
                  <div key={idx} className="violation-item">
                    <div className="violation-type">{(v.violation_type || "").replace(/_/g, " ")}</div>
                    <div className="violation-time">{new Date(v.created_at).toLocaleTimeString()}</div>
                  </div>
                ))
              )}
              {violations.length > 5 && (
                <p className="more-violations">+{violations.length - 5} more violations</p>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="action-buttons">
            <button onClick={fetchData} className="btn-refresh">
              🔄 Refresh Now
            </button>
            <button onClick={() => navigate("/admin")} className="btn-dashboard">
              📊 Full Dashboard
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export default MobileMonitorPage
