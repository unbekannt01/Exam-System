import express from "express"
import bcryptjs from "bcryptjs"
import jwt from "jsonwebtoken"
import pool from "../config/database.js"
import {
  verifyTokenAndSession,
  createSession,
  updateSessionTokenHash,
  logoutSession,
  getUserActiveSessions,
} from "../middleware/sessionManagement.middleware.js"

const router = express.Router()

// Register
router.post("/register", async (req, res) => {
  try {
    const { email, password, name, role, username } = req.body

    // Validation
    if (!email || !password || !name || !username) {
      return res.status(400).json({ error: "All fields are required" })
    }

    // Check if user exists
    const userExists = await pool.query(
      "SELECT * FROM users WHERE email = $1 OR username = $2", 
      [email, username]
    )
    
    if (userExists.rows.length > 0) {
      return res.status(400).json({ 
        error: "User with this email or username already exists" 
      })
    }

    // Hash password
    const hashedPassword = await bcryptjs.hash(password, 10)

    // Set default role as 'student' if not provided
    const userRole = role || "student"

    // Create user with UUID
    const result = await pool.query(
      `INSERT INTO users (id, email, username, password, name, role) 
       VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5) 
       RETURNING id, email, username, name, role, created_at`,
      [email, username, hashedPassword, name, userRole]
    )

    const user = result.rows[0]

    // Create session
    const deviceInfo = req.headers["user-agent"] || "unknown"
    const ipAddress = req.ip || req.connection.remoteAddress || "unknown"
    const { sessionId, expiresAt } = await createSession(user.id, deviceInfo, ipAddress)

    // Generate token with role included
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        role: user.role,
        username: user.username 
      }, 
      process.env.JWT_SECRET, 
      { expiresIn: "24h" }
    )

    // Update session with token hash
    await updateSessionTokenHash(sessionId, token)

    res.json({ 
      token, 
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
        role: user.role
      },
      sessionId,
      expiresAt
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Login - FIXED to accept both email and identifier
router.post("/login", async (req, res) => {
  try {
    const { email, password, identifier } = req.body
    
    // Support both 'email' and 'identifier' fields
    const loginIdentifier = email || identifier

    if (!loginIdentifier || !password) {
      return res.status(400).json({ error: "Email/username and password are required" })
    }

    // Check if user exists by email OR username
    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1 OR username = $1",
      [loginIdentifier]
    )

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" })
    }

    const user = result.rows[0]

    // Check password
    const isPasswordValid = await bcryptjs.compare(password, user.password)
    if (!isPasswordValid) {
      return res.status(401).json({ error: "Invalid credentials" })
    }

    // Get device info
    const deviceInfo = req.headers["user-agent"] || "unknown"
    const ipAddress = req.ip || req.connection.remoteAddress || "unknown"

    // Create session
    const { sessionId, expiresAt } = await createSession(user.id, deviceInfo, ipAddress)

    // Generate JWT token with all user data
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        role: user.role,
        username: user.username,
        name: user.name
      }, 
      process.env.JWT_SECRET, 
      { expiresIn: "24h" }
    )

    // Update session with token hash
    await updateSessionTokenHash(sessionId, token)

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        name: user.name,
        role: user.role
      },
      sessionId,
      expiresAt
    })
  } catch (error) {
    res.status(500).json({ error: "Login failed. Please try again." })
  }
})

// Verify token with session
router.post("/verify", verifyTokenAndSession, (req, res) => {
  try {
    res.json({ 
      valid: true, 
      user: req.user 
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Logout
router.post("/logout", verifyTokenAndSession, async (req, res) => {
  try {
    const sessionId = req.sessionId || req.body.sessionId

    if (!sessionId) {
      return res.status(400).json({ error: "Session ID required" })
    }

    await logoutSession(sessionId)

    res.json({ 
      success: true,
      message: "Logged out successfully" 
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get active sessions
router.get("/sessions", verifyTokenAndSession, async (req, res) => {
  try {
    const sessions = await getUserActiveSessions(req.user.id)
    res.json({ 
      success: true,
      sessions 
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router