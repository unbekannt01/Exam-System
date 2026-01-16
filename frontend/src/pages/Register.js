"use client"

import { useState } from "react"
import axios from "axios"
import "./Auth.css"

function Register({ setUser }) {
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    name: "",
    role: "student",
    username: "",
  })
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      console.log("[Frontend] Registering user:", formData.email)

      // FIXED: Correct endpoint with /api prefix
      const response = await axios.post(`${API_URL}/api/auth/register`, formData)
      
      console.log("[Frontend] Registration response:", response.data)

      const { token, user, sessionId, expiresAt } = response.data

      // Store all auth data
      localStorage.setItem("token", token)
      localStorage.setItem("sessionId", sessionId)  // IMPORTANT
      localStorage.setItem("user", JSON.stringify(user))
      localStorage.setItem("expiresAt", expiresAt)

      console.log("[Frontend] User registered successfully. Role:", user.role)

      // Set user in app state - App.js will handle navigation
      setUser(user)

      console.log("[Frontend] User state updated, App.js will redirect based on role")
    } catch (err) {
      console.error("[Frontend] Registration error:", err)
      setError(err.response?.data?.error || "Registration failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Create Account</h1>
        <p className="subtitle">Register for the exam system</p>

        {error && (
          <div className="error" style={{
            backgroundColor: '#fee',
            color: '#c33',
            padding: '10px',
            borderRadius: '5px',
            marginBottom: '15px'
          }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Full Name</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              placeholder="John Doe"
            />
          </div>

          <div className="form-group">
            <label>Username</label>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleChange}
              required
              placeholder="johndoe123"
            />
          </div>

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              placeholder="your@email.com"
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              minLength="6"
              placeholder="••••••••"
            />
          </div>

          <div className="form-group">
            <label>Role</label>
            <select name="role" value={formData.role} onChange={handleChange}>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            disabled={loading} 
            style={{ width: "100%" }}
          >
            {loading ? "Registering..." : "Register"}
          </button>
        </form>

        <p className="auth-link">
          Already have an account? <a href="/login">Login here</a>
        </p>
      </div>
    </div>
  )
}

export default Register