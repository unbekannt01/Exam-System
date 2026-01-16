import express from "express"
import { verifyToken } from "../middleware/auth.middleware.js"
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

// Get available exams for student - FIXED
router.get("/exams/available", verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
        e.*,
        sea.access_link,
        sea.is_active,
        sea.can_reattempt,
        sea.id as assignment_id,
        -- Check if already attempted
        (SELECT COUNT(*) FROM exam_attempts 
         WHERE exam_id = e.id AND student_id = $1) as attempt_count,
        -- Get last attempt status
        (SELECT status FROM exam_attempts 
         WHERE exam_id = e.id AND student_id = $1 
         ORDER BY start_time DESC LIMIT 1) as last_attempt_status
      FROM exams e 
      JOIN student_exam_assignments sea ON e.id = sea.exam_id 
      WHERE sea.student_id = $1 
        AND sea.is_active = true
      ORDER BY e.created_at DESC`,
      [req.user.id],
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Submit screen capture during exam
router.post("/exam/capture", verifyToken, async (req, res) => {
  try {
    const { exam_attempt_id, capture_data } = req.body

    if (!exam_attempt_id || !capture_data) {
      return res.status(400).json({ error: "Missing required fields" })
    }

    // Check if table exists first
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'screen_captures'
      );
    `)

    if (!tableCheck.rows[0].exists) {
      return res.json({ message: "Capture skipped (table not configured)", capture_id: null })
    }

    // Store capture in database
    const result = await pool.query(
      "INSERT INTO screen_captures (id, exam_attempt_id, capture_data) VALUES (uuid_generate_v4(), $1, $2) RETURNING id",
      [exam_attempt_id, capture_data],
    )

    res.json({ message: "Capture saved", capture_id: result.rows[0].id })
  } catch (error) {
    res.json({ message: "Capture skipped", capture_id: null })
  }
})

// Get exam by access link
router.get("/exam/:accessLink", verifyToken, async (req, res) => {
  try {
    const { accessLink } = req.params

    const assignmentResult = await pool.query(
      `SELECT sea.*, e.* 
       FROM student_exam_assignments sea
       JOIN exams e ON sea.exam_id = e.id
       WHERE sea.access_link = $1`,
      [accessLink],
    )

    if (assignmentResult.rows.length === 0) {
      return res.status(404).json({ error: "Exam not found or access denied" })
    }

    const assignment = assignmentResult.rows[0]

    if (assignment.student_id !== req.user.id) {
      return res.status(403).json({ error: "This exam is not assigned to you" })
    }

    if (!assignment.is_active) {
      return res.status(403).json({
        error: "This exam link has been deactivated by the administrator",
      })
    }

    if (assignment.student_id !== req.user.id) {
      return res.status(403).json({ error: "This exam is not assigned to you" })
    }

    const attemptCheck = await pool.query("SELECT * FROM exam_attempts WHERE exam_id = $1 AND student_id = $2", [
      assignment.exam_id,
      req.user.id,
    ])

    if (attemptCheck.rows.length > 0 && !assignment.can_reattempt) {
      return res.status(403).json({ error: "You have already attempted this exam" })
    }

    const questionsResult = await pool.query("SELECT * FROM questions WHERE exam_id = $1 ORDER BY id", [
      assignment.exam_id,
    ])

    const questions = await Promise.all(
      questionsResult.rows.map(async (q) => {
        if (q.question_type === "mcq") {
          const optionsResult = await pool.query(
            "SELECT id, option_text FROM mcq_options WHERE question_id = $1 ORDER BY id",
            [q.id],
          )
          return { ...q, options: optionsResult.rows }
        }
        return q
      }),
    )

    res.json({ ...assignment, questions })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Start exam
router.post("/exam/:examId/start", verifyToken, async (req, res) => {
  try {
    const examId = req.params.examId
    const studentId = req.user.id

    const completedAttempt = await pool.query(
      "SELECT * FROM exam_attempts WHERE exam_id = $1 AND student_id = $2 AND status = 'completed' ORDER BY end_time DESC LIMIT 1",
      [examId, studentId],
    )

    if (completedAttempt.rows.length > 0) {
      const assignmentResult = await pool.query(
        "SELECT can_reattempt FROM student_exam_assignments WHERE exam_id = $1 AND student_id = $2",
        [examId, studentId],
      )

      if (!assignmentResult.rows[0]?.can_reattempt) {
        return res.status(403).json({
          error: "You have already completed this exam. Please request admin for re-attempt if needed.",
          canRequestReattempt: true,
        })
      }
    }

    const activeAttempt = await pool.query(
      "SELECT * FROM exam_attempts WHERE exam_id = $1 AND student_id = $2 AND status = 'in_progress'",
      [examId, studentId],
    )

    if (activeAttempt.rows.length > 0) {
      return res.json({ message: "Exam already in progress", attempt: activeAttempt.rows[0] })
    }

    const attemptResult = await pool.query(
      "INSERT INTO exam_attempts (id, exam_id, student_id, start_time, status) VALUES (uuid_generate_v4(), $1, $2, NOW(), $3) RETURNING *",
      [examId, studentId, "in_progress"],
    )

    res.json({ message: "Exam started", attempt: attemptResult.rows[0] })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Submit answer (individual answer)
router.post("/answer/submit", verifyToken, async (req, res) => {
  try {
    const { exam_attempt_id, question_id, answer_text } = req.body

    if (!exam_attempt_id || !question_id || !answer_text) {
      return res.status(400).json({ error: "Missing required fields" })
    }

    const existingAnswer = await pool.query(
      "SELECT id FROM student_answers WHERE exam_attempt_id = $1 AND question_id = $2",
      [exam_attempt_id, question_id],
    )

    let result
    if (existingAnswer.rows.length > 0) {
      result = await pool.query(
        "UPDATE student_answers SET answer_text = $1 WHERE exam_attempt_id = $2 AND question_id = $3 RETURNING *",
        [answer_text, exam_attempt_id, question_id],
      )
    } else {
      result = await pool.query(
        "INSERT INTO student_answers (id, exam_attempt_id, question_id, answer_text) VALUES (uuid_generate_v4(), $1, $2, $3) RETURNING *",
        [exam_attempt_id, question_id, answer_text],
      )
    }

    res.json({ message: "Answer saved", answer: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

router.post("/exam/submit", verifyToken, async (req, res) => {
  try {
    const { exam_id, answers } = req.body
    const studentId = req.user.id

    if (!exam_id) {
      return res.status(400).json({ error: "Missing exam_id" })
    }

    const attemptResult = await pool.query(
      "SELECT * FROM exam_attempts WHERE exam_id = $1 AND student_id = $2 AND status = 'in_progress'",
      [exam_id, studentId],
    )

    if (attemptResult.rows.length === 0) {
      return res.status(404).json({ error: "No active exam attempt found" })
    }

    const attemptId = attemptResult.rows[0].id

    if (answers && Object.keys(answers).length > 0) {
      for (const [questionId, answerText] of Object.entries(answers)) {
        const existingAnswer = await pool.query(
          "SELECT id FROM student_answers WHERE exam_attempt_id = $1 AND question_id = $2",
          [attemptId, questionId],
        )

        if (existingAnswer.rows.length > 0) {
          await pool.query(
            "UPDATE student_answers SET answer_text = $1 WHERE exam_attempt_id = $2 AND question_id = $3",
            [answerText, attemptId, questionId],
          )
        } else {
          await pool.query(
            "INSERT INTO student_answers (id, exam_attempt_id, question_id, answer_text) VALUES (uuid_generate_v4(), $1, $2, $3)",
            [attemptId, questionId, answerText],
          )
        }
      }
    }

    // Calculate scores
    const autoGradeQuestionsResult = await pool.query("SELECT * FROM questions WHERE exam_id = $1", [exam_id])
    let totalPoints = 0
    let earnedPoints = 0

    for (const question of autoGradeQuestionsResult.rows) {
      totalPoints += question.points || 0

      if (question.question_type === "mcq") {
        const studentAnswer = answers ? answers[question.id] : null
        if (studentAnswer) {
          const optionsResult = await pool.query(
            "SELECT id FROM mcq_options WHERE question_id = $1 AND is_correct = true LIMIT 1",
            [question.id],
          )

          if (optionsResult.rows.length > 0 && optionsResult.rows[0].id == studentAnswer) {
            earnedPoints += question.points || 0
          }
        }
      }
    }

    const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0

    const updatedAttempt = await pool.query(
      "UPDATE exam_attempts SET status = $1, end_time = NOW(), score = $2, earned_points = $3, total_points = $4 WHERE id = $5 RETURNING *",
      ["completed", percentage, earnedPoints, totalPoints, attemptId],
    )

    const questionsResult = await pool.query("SELECT * FROM questions WHERE exam_id = $1 ORDER BY id", [exam_id])
    const detailedResults = await Promise.all(
      questionsResult.rows.map(async (q) => {
        const studentAnswer = answers ? answers[q.id] : null
        let isCorrect = false
        let correctAnswer = null
        let studentAnswerText = studentAnswer || "Not answered"

        if (q.question_type === "mcq") {
          const correctOption = await pool.query(
            "SELECT id, option_text FROM mcq_options WHERE question_id = $1 AND is_correct = true LIMIT 1",
            [q.id],
          )
          if (correctOption.rows.length > 0) {
            correctAnswer = correctOption.rows[0].option_text
            isCorrect = correctOption.rows[0].id == studentAnswer
          }
          if (studentAnswer) {
            const selectedOption = await pool.query("SELECT option_text FROM mcq_options WHERE id = $1", [
              studentAnswer,
            ])
            if (selectedOption.rows.length > 0) {
              studentAnswerText = selectedOption.rows[0].option_text
            }
          }
        }

        return {
          question_id: q.id,
          question_text: q.question_text,
          question_type: q.question_type,
          points: q.points,
          student_answer: studentAnswerText,
          correct_answer: correctAnswer,
          is_correct: isCorrect,
          points_earned: isCorrect ? q.points : 0,
        }
      }),
    )

    res.json({
      message: "Exam submitted successfully",
      attempt: updatedAttempt.rows[0],
      score: {
        percentage,
        earned: earnedPoints,
        total: totalPoints,
      },
      instant_results: detailedResults,
      has_mcq: questionsResult.rows.some((q) => q.question_type === "mcq"),
    })
  } catch (error) {
    console.error("[v0] Error submitting exam:", error)
    res.status(500).json({ error: error.message })
  }
})

router.get("/exam/:examId/results", verifyToken, async (req, res) => {
  try {
    const { examId } = req.params
    const studentId = req.user.id

    const attemptResult = await pool.query(
      "SELECT * FROM exam_attempts WHERE exam_id = $1 AND student_id = $2 AND status = 'completed' ORDER BY end_time DESC LIMIT 1",
      [examId, studentId],
    )

    if (attemptResult.rows.length === 0) {
      return res.status(404).json({ error: "No completed exam found" })
    }

    const attempt = attemptResult.rows[0]

    attempt.auto_score = attempt.score || 0

    const examResult = await pool.query("SELECT * FROM exams WHERE id = $1", [examId])

    if (examResult.rows.length === 0) {
      return res.status(404).json({ error: "Exam not found" })
    }

    const exam = examResult.rows[0]

    const questionsResult = await pool.query("SELECT * FROM questions WHERE exam_id = $1 ORDER BY id", [examId])

    const questions = await Promise.all(
      questionsResult.rows.map(async (q) => {
        const answerResult = await pool.query(
          "SELECT answer_text FROM student_answers WHERE exam_attempt_id = $1 AND question_id = $2",
          [attempt.id, q.id],
        )

        let options = []
        if (q.question_type === "mcq") {
          const optionsResult = await pool.query(
            "SELECT id, option_text, is_correct FROM mcq_options WHERE question_id = $1 ORDER BY id",
            [q.id],
          )
          options = optionsResult.rows
        }

        return {
          ...q,
          studentAnswer: answerResult.rows.length > 0 ? answerResult.rows[0].answer_text : null,
          options,
        }
      }),
    )

    res.json({ exam, attempt, questions })
  } catch (error) {
    console.error("[v0] Error fetching results:", error)
    res.status(500).json({ error: error.message })
  }
})

// Log violation during exam
router.post("/exam/violation", verifyToken, async (req, res) => {
  try {
    const { exam_attempt_id, violation_type, description } = req.body

    if (!exam_attempt_id || !violation_type) {
      return res.status(400).json({ error: "Missing required fields" })
    }

    const result = await pool.query(
      "INSERT INTO violation_logs (id, exam_attempt_id, violation_type, description) VALUES (uuid_generate_v4(), $1, $2, $3) RETURNING id",
      [exam_attempt_id, violation_type, description],
    )

    res.json({ message: "Violation logged", violation_id: result.rows[0].id })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

router.post("/exam/:examId/request-reattempt", verifyToken, async (req, res) => {
  try {
    const { examId } = req.params
    const studentId = req.user.id
    const { reason } = req.body

    if (!reason) {
      return res.status(400).json({ error: "Reason is required" })
    }

    const existingRequest = await pool.query(
      "SELECT * FROM reattempt_requests WHERE exam_id = $1 AND student_id = $2 AND status = 'pending'",
      [examId, studentId],
    )

    if (existingRequest.rows.length > 0) {
      return res.status(400).json({ error: "You already have a pending re-attempt request" })
    }

    const result = await pool.query(
      "INSERT INTO reattempt_requests (id, student_id, exam_id, reason, status, created_at) VALUES (uuid_generate_v4(), $1, $2, $3, $4, NOW()) RETURNING *",
      [studentId, examId, reason, "pending"],
    )

    res.json({ message: "Re-attempt request submitted", request: result.rows[0] })
  } catch (error) {
    console.error("[v0] Error submitting reattempt request:", error)
    res.status(500).json({ error: error.message })
  }
})

// Submit camera/mic stream data
router.post("/exam/stream", verifyToken, async (req, res) => {
  try {
    const { exam_attempt_id, stream_data, stream_type } = req.body

    if (!exam_attempt_id || !stream_data) {
      return res.status(400).json({ error: "Missing required fields" })
    }

    const result = await pool.query(
      "INSERT INTO camera_streams (id, exam_attempt_id, stream_data, stream_type, created_at) VALUES (uuid_generate_v4(), $1, $2, $3, NOW()) RETURNING id",
      [exam_attempt_id, stream_data, stream_type || "camera"],
    )

    res.json({ message: "Stream data saved", stream_id: result.rows[0].id })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

router.post("/recording", verifyToken, upload.single("recording"), async (req, res) => {
  try {
    const { timestamp, duration } = req.body

    if (!req.file) {
      return res.status(400).json({ error: "No video file provided" })
    }

    // Get the most recent in-progress or just completed attempt for this student
    const attemptResult = await pool.query(
      "SELECT id FROM exam_attempts WHERE student_id = $1 ORDER BY start_time DESC LIMIT 1",
      [req.user.id],
    )

    if (attemptResult.rows.length === 0) {
      return res.status(404).json({ error: "No exam attempt found" })
    }

    const attemptId = attemptResult.rows[0].id

    // Store video in database
    const result = await pool.query(
      `INSERT INTO video_recordings 
       (id, exam_attempt_id, recording_type, video_data, video_size, duration_seconds, mime_type, file_format, created_at)
       VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, $7, NOW())
       RETURNING id, video_size, duration_seconds`,
      [
        attemptId,
        "screen_and_webcam",
        req.file.buffer,
        req.file.size,
        duration || 0,
        req.file.mimetype || "video/webm",
        "webm",
      ],
    )

    res.json({
      message: "Recording uploaded successfully",
      recording_id: result.rows[0].id,
      size: result.rows[0].video_size,
      duration: result.rows[0].duration_seconds,
    })
  } catch (error) {
    console.error("[v0] Error uploading recording:", error)
    res.status(500).json({ error: error.message })
  }
})

// Get student exam history
router.get("/exams/history", verifyToken, async (req, res) => {
  try {
    const studentId = req.user.id

    const result = await pool.query(
      `SELECT 
        ea.*,
        e.title,
        e.description,
        e.duration_minutes,
        e.passing_score,
        COUNT(DISTINCT sa.id) as questions_answered
      FROM exam_attempts ea
      JOIN exams e ON ea.exam_id = e.id
      LEFT JOIN student_answers sa ON ea.id = sa.exam_attempt_id
      WHERE ea.student_id = $1
      GROUP BY ea.id, e.title, e.description, e.duration_minutes, e.passing_score
      ORDER BY ea.end_time DESC NULLS LAST, ea.start_time DESC`,
      [studentId],
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

router.post("/reattempt-request", verifyToken, async (req, res) => {
  try {
    const { assignment_id, reason } = req.body
    const studentId = req.user.id

    if (!assignment_id || !reason) {
      return res.status(400).json({ error: "assignment_id and reason are required" })
    }

    // Check if assignment exists and belongs to student
    const assignmentCheck = await pool.query(
      "SELECT * FROM student_exam_assignments WHERE id = $1 AND student_id = $2",
      [assignment_id, studentId],
    )

    if (assignmentCheck.rows.length === 0) {
      return res.status(404).json({ error: "Assignment not found or does not belong to you" })
    }

    const assignment = assignmentCheck.rows[0]

    // Check if there's already a pending request for this exam
    const existingRequest = await pool.query(
      "SELECT * FROM reattempt_requests WHERE exam_id = $1 AND student_id = $2 AND status = 'pending'",
      [assignment.exam_id, studentId],
    )

    if (existingRequest.rows.length > 0) {
      return res.status(400).json({ error: "You already have a pending reattempt request for this exam" })
    }

    const result = await pool.query(
      `INSERT INTO reattempt_requests (id, student_id, exam_id, reason, status, created_at)
       VALUES (uuid_generate_v4(), $1, $2, $3, 'pending', NOW())
       RETURNING *`,
      [studentId, assignment.exam_id, reason],
    )

    res.json({ message: "Reattempt request submitted successfully", request: result.rows[0] })
  } catch (error) {
    console.error("[v0] Error submitting reattempt request:", error)
    res.status(500).json({ error: error.message })
  }
})

export default router
