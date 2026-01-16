/* eslint-disable no-unused-vars */
"use client"

import { useState, useEffect, useCallback } from "react"
import { useParams, useSearchParams } from "react-router-dom"
import axios from "axios"

function MobileMonitorPage() {
  const { attemptId } = useParams()
  const [searchParams] = useSearchParams()
  const [cameraStream, setCameraStream] = useState(null)
  const [attemptInfo, setAttemptInfo] = useState(null)
  const [violations, setViolations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastUpdate, setLastUpdate] = useState(null)

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = searchParams.get("token") || localStorage.getItem("token")

  const fetchData = useCallback(async () => {
    try {
      // Fetch latest camera stream
      const streamRes = await axios.get(`${API_URL}/api/admin/exam/attempt/${attemptId}/stream?limit=1`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (streamRes.data.length > 0) {
        setCameraStream(streamRes.data[0])
        setLastUpdate(new Date())
      }

      // Fetch violations
      const violationsRes = await axios.get(`${API_URL}/api/admin/exam-attempt/${attemptId}/violations`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setViolations(violationsRes.data)

      setLoading(false)
    } catch (err) {
      console.error("[v0] Error fetching mobile monitor data:", err)
      setError("Failed to load monitoring data")
      setLoading(false)
    }
  }, [API_URL, attemptId, token])

  useEffect(() => {
    fetchData()
    const interval = setInterval(fetchData, 2000) // Refresh every 2 seconds
    return () => clearInterval(interval)
  }, [fetchData])

  if (loading) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          color: "white",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              width: "50px",
              height: "50px",
              border: "4px solid rgba(255,255,255,0.3)",
              borderTop: "4px solid white",
              borderRadius: "50%",
              animation: "spin 1s linear infinite",
              margin: "0 auto 20px",
            }}
          ></div>
          <p>Loading monitor...</p>
          <style>{`
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          background: "#dc3545",
          color: "white",
          padding: "20px",
          textAlign: "center",
        }}
      >
        <div>
          <h2>Error</h2>
          <p>{error}</p>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: "white",
              color: "#dc3545",
              border: "none",
              padding: "10px 20px",
              borderRadius: "6px",
              marginTop: "20px",
              cursor: "pointer",
              fontWeight: "600",
            }}
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#1a1a2e",
        color: "white",
        padding: "15px",
      }}
    >
      {/* Header */}
      <div
        style={{
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          padding: "15px",
          borderRadius: "12px",
          marginBottom: "15px",
          textAlign: "center",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "18px" }}>Live Monitor</h2>
        {lastUpdate && (
          <p style={{ margin: "5px 0 0", fontSize: "12px", opacity: 0.8 }}>
            Last update: {lastUpdate.toLocaleTimeString()}
          </p>
        )}
      </div>

      {/* Camera Feed */}
      <div
        style={{
          background: "#16213e",
          borderRadius: "12px",
          overflow: "hidden",
          marginBottom: "15px",
        }}
      >
        <div
          style={{
            background: "#0f3460",
            padding: "10px 15px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontWeight: "600", fontSize: "14px" }}>Camera Feed</span>
          <span
            style={{
              background: cameraStream ? "#10b981" : "#ef4444",
              padding: "4px 10px",
              borderRadius: "20px",
              fontSize: "11px",
              fontWeight: "600",
            }}
          >
            {cameraStream ? "LIVE" : "OFFLINE"}
          </span>
        </div>
        <div
          style={{
            aspectRatio: "4/3",
            background: "#000",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {cameraStream?.stream_data ? (
            <img
              src={cameraStream.stream_data || "/placeholder.svg"}
              alt="Student Camera"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          ) : (
            <p style={{ color: "#666" }}>Waiting for camera...</p>
          )}
        </div>
      </div>

      {/* Violations */}
      <div
        style={{
          background: "#16213e",
          borderRadius: "12px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            background: "#0f3460",
            padding: "10px 15px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontWeight: "600", fontSize: "14px" }}>Violations</span>
          <span
            style={{
              background: violations.length > 0 ? "#ef4444" : "#10b981",
              padding: "4px 10px",
              borderRadius: "20px",
              fontSize: "11px",
              fontWeight: "600",
            }}
          >
            {violations.length}
          </span>
        </div>
        <div style={{ padding: "10px", maxHeight: "200px", overflowY: "auto" }}>
          {violations.length === 0 ? (
            <p style={{ textAlign: "center", color: "#10b981", padding: "20px 0" }}>No violations detected</p>
          ) : (
            violations.map((v, idx) => (
              <div
                key={idx}
                style={{
                  background: "#0f3460",
                  padding: "10px",
                  borderRadius: "8px",
                  marginBottom: "8px",
                  borderLeft: "3px solid #ef4444",
                }}
              >
                <div style={{ fontWeight: "600", fontSize: "13px", textTransform: "uppercase" }}>
                  {(v.violation_type || "").replace(/_/g, " ")}
                </div>
                <div style={{ fontSize: "11px", color: "#999", marginTop: "4px" }}>
                  {new Date(v.created_at).toLocaleTimeString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Refresh Button */}
      <button
        onClick={fetchData}
        style={{
          width: "100%",
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          color: "white",
          border: "none",
          padding: "15px",
          borderRadius: "12px",
          marginTop: "15px",
          fontSize: "16px",
          fontWeight: "600",
          cursor: "pointer",
        }}
      >
        Refresh Now
      </button>
    </div>
  )
}

export default MobileMonitorPage
