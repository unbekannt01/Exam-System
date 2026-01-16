import jwt from "jsonwebtoken";
import pool from "../config/database.js";
import crypto from "crypto";

// Hash token for secure storage
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Generate unique session ID
function generateSessionId() {
  return crypto.randomBytes(16).toString("hex");
}

// --- FIXED FUNCTION (Removed duplicate lines) ---
export async function initializeSessionManagement() {
  try {
    await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        session_id VARCHAR(255) UNIQUE NOT NULL,
        token_hash VARCHAR(255) NOT NULL,
        device_info VARCHAR(500),
        ip_address VARCHAR(45),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expires_at TIMESTAMP NOT NULL,
        is_active BOOLEAN DEFAULT true,
        logout_reason VARCHAR(255)
      );
    `);
    console.log("Session management table initialized");
  } catch (error) {
    console.error("Error initializing session table:", error);
  }
}

// Verify session and token (Middleware)
export async function verifyTokenAndSession(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No token provided" });
    }

    const token = authHeader.split(" ")[1];
    const sessionId = req.headers["x-session-id"];

    if (!sessionId) {
      return res.status(401).json({ error: "No session ID provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await pool.query(
      `SELECT * FROM user_sessions
       WHERE session_id = $1 AND user_id = $2 AND is_active = true`,
      [sessionId, decoded.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: "Session not found or expired" });
    }

    const session = result.rows[0];

    if (new Date(session.expires_at) < new Date()) {
      await pool.query(`UPDATE user_sessions SET is_active = false WHERE id = $1`, [session.id]);
      return res.status(401).json({ error: "Session expired" });
    }

    const tokenHash = hashToken(token);
    // Note: ensure your login logic updates the token_hash correctly
    if (session.token_hash && session.token_hash !== tokenHash) {
       // Optional: You might want to allow empty hash during initial creation window
       return res.status(401).json({ error: "Token mismatch" });
    }

    await pool.query(`UPDATE user_sessions SET last_activity = CURRENT_TIMESTAMP WHERE id = $1`, [session.id]);

    req.user = decoded;
    req.sessionId = sessionId;
    next();
  } catch (error) {
    console.error("Auth Middleware Error:", error); 
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

// Create new session (max 2 per user logic to be handled in controller if needed)
export async function createSession(userId, deviceInfo, ipAddress) {
  const sessionId = generateSessionId();
  // Set expiry to 24 hours from now
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  const result = await pool.query(
    `INSERT INTO user_sessions
     (user_id, session_id, token_hash, device_info, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING session_id`,
    [userId, sessionId, "", deviceInfo || "unknown", ipAddress || "unknown", expiresAt]
  );

  return {
    sessionId: result.rows[0].session_id,
    expiresAt,
  };
}

export async function updateSessionTokenHash(sessionId, token) {
  const tokenHash = hashToken(token);
  await pool.query(`UPDATE user_sessions SET token_hash = $1 WHERE session_id = $2`, [tokenHash, sessionId]);
}

export async function logoutSession(sessionId) {
  await pool.query(`UPDATE user_sessions SET is_active = false WHERE session_id = $1`, [sessionId]);
}

export async function getUserActiveSessions(userId) {
  const result = await pool.query(
    `SELECT session_id, device_info, ip_address, created_at, last_activity
     FROM user_sessions
     WHERE user_id = $1 AND is_active = true`,
    [userId]
  );
  return result.rows;
}