import jwt from "jsonwebtoken"

export function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader) {
      return res.status(401).json({ error: "Authorization header is missing" })
    }

    const token = authHeader.split(" ")[1]
    if (!token) {
      return res.status(401).json({ error: "No token provided" })
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      req.user = decoded
      next()
    } catch (error) {
      return res.status(401).json({ error: "Invalid or expired token" })
    }
  } catch (error) {
    res.status(500).json({ error: "Internal server error" })
  }
}

export function generateToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
  }

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: "2h",
  })
}

// Mock functions for session management
const activeSessions = new Map() // Store user sessions in memory

function getUserSessions(userId) {
  return activeSessions.get(userId) || []
}

function addSession(userId, sessionId) {
  const sessions = getUserSessions(userId)
  sessions.push(sessionId)
  activeSessions.set(userId, sessions)
}

function logoutSession(sessionId) {
  for (const [userId, sessions] of activeSessions.entries()) {
    const index = sessions.indexOf(sessionId)
    if (index !== -1) {
      sessions.splice(index, 1)
      activeSessions.set(userId, sessions)
      break
    }
  }
}

// Middleware to enforce session limit
export function enforceSessionLimit(req, res, next) {
  const userSessions = getUserSessions(req.user.id)

  if (userSessions.length >= 2) {
    const oldestSession = userSessions.shift()
    logoutSession(oldestSession)
    console.log(`Logged out oldest session for user ${req.user.id}`)
  }

  const newSessionId = `${req.user.id}-${Date.now()}`
  addSession(req.user.id, newSessionId)
  req.sessionId = newSessionId

  next()
}
