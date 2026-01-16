import express from "express"
import { verifyToken } from "../middleware/auth.middleware.js"
import pool from "../config/database.js"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const screenshotsDir = path.join(__dirname, "../screenshots")

// Create screenshots directory if it doesn't exist
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true })
}

const router = express.Router()

router.post("/capture", verifyToken, async (req, res) => {
  try {
    const { exam_attempt_id, screenshot, captured_at } = req.body

    if (!screenshot || !exam_attempt_id) {
      return res.status(400).json({ error: "Missing screenshot or exam_attempt_id" })
    }

    // Decode base64 image
    const base64Data = screenshot.replace(/^data:image\/\w+;base64,/, "")
    const buffer = Buffer.from(base64Data, "base64")

    // Create filename with timestamp
    const timestamp = Date.now()
    const filename = `attempt_${exam_attempt_id}_${timestamp}.jpg`
    const filepath = path.join(screenshotsDir, filename)

    // Save image file
    fs.writeFileSync(filepath, buffer)

    // Store metadata in database
    await pool.query(
      "INSERT INTO screen_recordings (exam_attempt_id, screenshot_path, captured_at) VALUES ($1, $2, $3)",
      [exam_attempt_id, filename, captured_at || new Date()],
    )

    res.json({ message: "Screenshot captured", filename })
  } catch (error) {
    console.error("Screenshot capture error:", error)
    res.status(500).json({ error: error.message })
  }
})

router.get("/attempt/:attemptId/screenshots", verifyToken, async (req, res) => {
  try {
    const { attemptId } = req.params

    const result = await pool.query(
      "SELECT * FROM screen_recordings WHERE exam_attempt_id = $1 ORDER BY captured_at ASC",
      [attemptId],
    )

    res.json(result.rows)
  } catch (error) {
    console.error("Error fetching screenshots:", error)
    res.status(500).json({ error: error.message })
  }
})

// Get screenshot image file
router.get("/screenshot/:filename", verifyToken, async (req, res) => {
  try {
    const { filename } = req.params
    const filepath = path.join(screenshotsDir, filename)

    // Validate path to prevent directory traversal
    if (!filepath.startsWith(screenshotsDir)) {
      return res.status(403).json({ error: "Forbidden" })
    }

    if (!fs.existsSync(filepath)) {
      return res.status(404).json({ error: "Screenshot not found" })
    }

    res.sendFile(filepath)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

router.post("/violation", verifyToken, async (req, res) => {
  try {
    const { exam_attempt_id, violation_type, description } = req.body

    await pool.query("INSERT INTO violation_logs (exam_attempt_id, violation_type, description) VALUES ($1, $2, $3)", [
      exam_attempt_id,
      violation_type,
      description,
    ])

    res.json({ message: "Violation logged" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get violations for exam attempt
router.get("/attempt/:attemptId/violations", verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM violation_logs WHERE exam_attempt_id = $1 ORDER BY created_at DESC",
      [req.params.attemptId],
    )
    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

router.get("/active-attempts", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can view active attempts" })
    }

    const result = await pool.query(
      `SELECT ea.*, u.name, u.email, e.title as exam_title, 
              ea.start_time as started_at,
              (SELECT COUNT(*) FROM camera_streams cs WHERE cs.exam_attempt_id = ea.id) as screenshot_count,
              (SELECT COUNT(*) FROM violation_logs vl WHERE vl.exam_attempt_id = ea.id) as violation_count
       FROM exam_attempts ea
       JOIN users u ON ea.student_id = u.id
       JOIN exams e ON ea.exam_id = e.id
       WHERE ea.status = 'in_progress'
       ORDER BY ea.start_time DESC`,
    )

    res.json(result.rows)
  } catch (error) {
    console.error("Error fetching active attempts:", error)
    res.status(500).json({ error: error.message })
  }
})

// Get monitoring data for specific attempt
router.get("/attempt/:attemptId/data", verifyToken, async (req, res) => {
  try {
    const { attemptId } = req.params

    const attemptResult = await pool.query(
      `SELECT ea.*, u.name, u.email, e.title as exam_title
       FROM exam_attempts ea
       JOIN users u ON ea.student_id = u.id
       JOIN exams e ON ea.exam_id = e.id
       WHERE ea.id = $1`,
      [attemptId],
    )

    if (attemptResult.rows.length === 0) {
      return res.status(404).json({ error: "Attempt not found" })
    }

    const cameraStreamsResult = await pool.query(
      "SELECT * FROM camera_streams WHERE exam_attempt_id = $1 ORDER BY created_at DESC LIMIT 20",
      [attemptId],
    )

    const screenshotsResult = await pool.query(
      "SELECT * FROM screen_recordings WHERE exam_attempt_id = $1 ORDER BY captured_at ASC",
      [attemptId],
    )

    const violationsResult = await pool.query(
      "SELECT * FROM violation_logs WHERE exam_attempt_id = $1 ORDER BY created_at ASC",
      [attemptId],
    )

    res.json({
      attempt: attemptResult.rows[0],
      screenshots: screenshotsResult.rows,
      cameraStreams: cameraStreamsResult.rows,
      violations: violationsResult.rows,
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router
