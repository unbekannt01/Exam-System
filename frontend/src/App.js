/* eslint-disable react-hooks/exhaustive-deps */
"use client"

import { useState, useEffect } from "react"
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom"
import axios from "axios"
import Login from "./pages/Login"
import Register from "./pages/Register"
import StudentDashboard from "./pages/StudentDashboard"
import ExamPage from "./pages/ExamPage"
import AdminDashboard from "./pages/AdminDashboard"
import ReattemptRequestPage from "./pages/ReattemptRequestPage"
import ResultsPage from "./pages/ResultsPage"
import MobileMonitorPage from "./pages/MobileMonitorPage"
import "./App.css"

function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"

  // Check for existing session on mount
  useEffect(() => {
    const token = localStorage.getItem("token")
    const storedUser = localStorage.getItem("user")

    if (token && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser)
        setUser(parsedUser)
      } catch (error) {
        console.error("[App] Error parsing stored user:", error)
        localStorage.removeItem("user")
      }
      verifyToken(token)
    } else {
      setLoading(false)
    }
  }, [])

  const verifyToken = async (token) => {
    try {
      const sessionId = localStorage.getItem("sessionId")

      const response = await axios.post(
        `${API_URL}/api/auth/verify`,
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-session-id": sessionId,
          },
        },
      )

      setUser(response.data.user)
      localStorage.setItem("user", JSON.stringify(response.data.user))
    } catch (error) {
      console.error("[App] Token verification failed:", error)
      localStorage.removeItem("token")
      localStorage.removeItem("sessionId")
      localStorage.removeItem("user")
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem("token")
      const sessionId = localStorage.getItem("sessionId")

      if (token && sessionId) {
        await axios.post(
          `${API_URL}/api/auth/logout`,
          { sessionId },
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "x-session-id": sessionId,
            },
          },
        )
      }
    } catch (error) {
      console.error("[App] Logout error:", error)
    } finally {
      localStorage.removeItem("token")
      localStorage.removeItem("sessionId")
      localStorage.removeItem("user")
      setUser(null)
    }
  }

  if (loading) {
    return (
      <div
        className="loading"
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "100vh",
          fontSize: "18px",
          color: "#667eea",
        }}
      >
        Loading...
      </div>
    )
  }

  return (
    <Router>
      <Routes>
        <Route path="/mobile-monitor/:attemptId" element={<MobileMonitorPage />} />

        {!user ? (
          <>
            <Route path="/login" element={<Login setUser={setUser} />} />
            <Route path="/register" element={<Register setUser={setUser} />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </>
        ) : (
          <>
            {user.role === "admin" ? (
              <>
                <Route path="/admin" element={<AdminDashboard user={user} onLogout={handleLogout} />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </>
            ) : (
              <>
                <Route path="/student" element={<StudentDashboard user={user} onLogout={handleLogout} />} />
                <Route path="/exam/:accessLink" element={<ExamPage user={user} />} />
                <Route path="/student/exam/:examId/request-reattempt" element={<ReattemptRequestPage user={user} />} />
                <Route path="/student/exam/:examId/results" element={<ResultsPage user={user} />} />
                <Route path="*" element={<Navigate to="/student" replace />} />
              </>
            )}
          </>
        )}
      </Routes>
    </Router>
  )
}

export default App
