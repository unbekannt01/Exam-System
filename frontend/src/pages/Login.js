import { useState } from "react"
import axios from "axios"
import "./Auth.css"

function Login({ setUser }) {
  const [formData, setFormData] = useState({ 
    identifier: "", 
    password: "" 
  })
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  // const navigate = useNavigate()
  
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
      console.log("[Frontend] Attempting login with:", formData.identifier)
      
      // FIXED: Correct API endpoint with /api prefix
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        identifier: formData.identifier,  // Backend accepts this as email OR username
        password: formData.password
      })

      console.log("[Frontend] Login response:", response.data)

      const { token, user, sessionId, expiresAt } = response.data

      // Store all auth data in localStorage
      localStorage.setItem("token", token)
      localStorage.setItem("sessionId", sessionId)  // IMPORTANT: Store session ID
      localStorage.setItem("user", JSON.stringify(user))
      localStorage.setItem("expiresAt", expiresAt)

      console.log("[Frontend] Auth data stored. User role:", user.role)

      // Set user in app state - THIS WILL TRIGGER APP.JS RE-RENDER
      setUser(user)

      console.log("[Frontend] User state updated, navigation will happen automatically")
      
      // App.js routing will handle navigation based on user.role
      // No need for manual navigate() as App.js will redirect
    } catch (err) {
      console.error("[Frontend] Login error:", err)
      
      const errorMessage = err.response?.data?.error 
        || err.response?.data?.message 
        || err.message 
        || "Login failed. Please try again."
      
      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1>Proctored Exam System</h1>
        <p className="subtitle">Login to your account</p>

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
            <label>Username or Email</label>
            <input
              type="text"
              name="identifier"
              value={formData.identifier}
              onChange={handleChange}
              required
              placeholder="Enter your username or email"
              autoComplete="username"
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
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            disabled={loading} 
            style={{ width: "100%" }}
          >
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="auth-link">
          Don't have an account? <a href="/register">Register here</a>
        </p>
      </div>
    </div>
  )
}

export default Login