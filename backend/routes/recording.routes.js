import express from "express"
import { verifyTokenAndSession } from "../middleware/sessionManagement.middleware.js"
import pool from "../config/database.js"
import multer from "multer"

const router = express.Router()

// Configure multer for video uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB
  },
})

// Upload recording
router.post("/upload-recording", verifyTokenAndSession, upload.single("video"), async (req, res) => {
  try {
    const { exam_attempt_id, video_size, duration_seconds, recording_type } = req.body

    if (!req.file) {
      return res.status(400).json({ error: "No video file provided" })
    }

    // Store video in database
    const result = await pool.query(
      `INSERT INTO video_recordings 
       (exam_attempt_id, recording_type, video_data, video_size, duration_seconds, mime_type)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, video_size, duration_seconds`,
      [
        exam_attempt_id,
        recording_type || "screen_and_webcam",
        req.file.buffer,
        video_size,
        duration_seconds,
        req.file.mimetype,
      ],
    )

    res.json({
      message: "Recording uploaded successfully",
      recording_id: result.rows[0].id,
      size: result.rows[0].video_size,
      duration: result.rows[0].duration_seconds,
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get single recording by attempt ID
router.get("/:attemptId", verifyTokenAndSession, async (req, res) => {
  try {
    const { attemptId } = req.params

    const result = await pool.query("SELECT * FROM video_recordings WHERE exam_attempt_id = $1 LIMIT 1", [attemptId])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Recording not found" })
    }

    const recording = result.rows[0]

    res.set({
      "Content-Type": recording.mime_type || "video/mp4",
      "Content-Length": recording.video_size,
    })

    res.send(recording.video_data)
  } catch (error) {
    console.error("[v0] Error fetching recording:", error)
    res.status(500).json({ error: error.message })
  }
})

// List all recordings for exam attempt
router.get("/attempt/:attemptId", verifyTokenAndSession, async (req, res) => {
  try {
    const { attemptId } = req.params

    const result = await pool.query(
      "SELECT id, exam_attempt_id, recording_type, video_size, duration_seconds, created_at FROM video_recordings WHERE exam_attempt_id = $1 ORDER BY created_at DESC",
      [attemptId],
    )

    res.json(result.rows)
  } catch (error) {
    console.error("[v0] Error listing recordings:", error)
    res.status(500).json({ error: error.message })
  }
})

// Live monitoring route - get most recent recording
router.get("/live-monitoring/:attemptId", verifyTokenAndSession, async (req, res) => {
  try {
    const { attemptId } = req.params

    const result = await pool.query(
      "SELECT video_data, mime_type, video_size FROM video_recordings WHERE exam_attempt_id = $1 ORDER BY created_at DESC LIMIT 1",
      [attemptId],
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No recording found for this attempt" })
    }

    const recording = result.rows[0]

    res.set({
      "Content-Type": recording.mime_type || "video/mp4",
      "Content-Length": recording.video_size,
    })

    res.send(recording.video_data)
  } catch (error) {
    console.error("[v0] Error fetching live monitoring:", error)
    res.status(500).json({ error: error.message })
  }
})

export default router
