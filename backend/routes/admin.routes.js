import express from "express"
import { verifyToken } from "../middleware/auth.middleware.js"
import pool from "../config/database.js"
import { v4 as uuidv4 } from "uuid"

const router = express.Router()

// Middleware to check admin permissions
const checkAdminPermissions = (req, res, next) => {
  if (!req.user || !req.user.role) {
    return res.status(401).json({ error: "Unauthorized. User information is missing." })
  }

  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Access denied. Admin permissions required." })
  }

  next()
}

// Apply both middlewares to all admin routes
router.use(verifyToken)
router.use(checkAdminPermissions)

// Assign exam to student - FIXED for duplicate assignments
router.post("/exam/assign", async (req, res) => {
  try {
    const { exam_id, student_email } = req.body

    if (!exam_id || !student_email) {
      return res.status(400).json({ error: "exam_id and student_email are required" })
    }

    // Get student by email
    const studentResult = await pool.query("SELECT * FROM users WHERE email = $1", [student_email])
    if (studentResult.rows.length === 0) {
      return res.status(404).json({ error: "Student not found" })
    }

    const student = studentResult.rows[0]

    // Check if assignment already exists
    const existingAssignment = await pool.query(
      "SELECT * FROM student_exam_assignments WHERE exam_id = $1 AND student_id = $2",
      [exam_id, student.id],
    )

    let result
    if (existingAssignment.rows.length > 0) {
      // Update existing assignment - keep same access_link but reactivate
      result = await pool.query(
        `UPDATE student_exam_assignments 
         SET is_active = true, can_reattempt = false 
         WHERE exam_id = $1 AND student_id = $2 
         RETURNING *`,
        [exam_id, student.id],
      )

      return res.json({
        message: "Exam re-assigned to student (existing assignment reactivated)",
        assignment: result.rows[0],
        examLink: `${process.env.FRONTEND_URL || "http://localhost:3000"}/exam/${result.rows[0].access_link}`,
        isUpdate: true,
      })
    } else {
      // Create new assignment
      const accessLink = uuidv4()
      result = await pool.query(
        `INSERT INTO student_exam_assignments 
         (exam_id, student_id, access_link, is_active, can_reattempt) 
         VALUES ($1, $2, $3, true, false) 
         RETURNING *`,
        [exam_id, student.id, accessLink],
      )

      return res.json({
        message: "Exam assigned to student",
        assignment: result.rows[0],
        examLink: `${process.env.FRONTEND_URL || "http://localhost:3000"}/exam/${accessLink}`,
        isUpdate: false,
      })
    }
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get all students
router.get("/students", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, created_at FROM users WHERE role = 'student' ORDER BY created_at DESC",
    )
    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get exam results
router.get("/exam/:examId/results", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ea.*, u.name, u.email FROM exam_attempts ea 
       JOIN users u ON ea.student_id = u.id 
       WHERE ea.exam_id = $1 ORDER BY ea.end_time DESC`,
      [req.params.examId],
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get ongoing exams (students currently taking exams)
router.get("/ongoing-exams", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        ea.id as attempt_id,
        u.id as student_id,
        u.name as student_name,
        u.email as student_email,
        e.id as exam_id,
        e.title as exam_title,
        ea.start_time,
        e.duration_minutes,
        ROUND(EXTRACT(EPOCH FROM (ea.start_time + INTERVAL '1 minute' * e.duration_minutes - NOW())) / 60, 1) as time_remaining_minutes,
        CASE 
          WHEN EXTRACT(EPOCH FROM (ea.start_time + INTERVAL '1 minute' * e.duration_minutes - NOW())) / 60 < 0 THEN 'expired'
          WHEN EXTRACT(EPOCH FROM (ea.start_time + INTERVAL '1 minute' * e.duration_minutes - NOW())) / 60 < 5 THEN 'warning'
          ELSE 'active'
        END as status_type
      FROM exam_attempts ea
      JOIN users u ON ea.student_id = u.id
      JOIN exams e ON ea.exam_id = e.id
      WHERE ea.status = 'in_progress'
        AND EXTRACT(EPOCH FROM (ea.start_time + INTERVAL '1 minute' * e.duration_minutes - NOW())) / 60 > -5
      ORDER BY ea.start_time DESC
    `)

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get all exam attempts (for history)
router.get("/exam-attempts/all", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        ea.*,
        u.name as student_name,
        u.email as student_email,
        e.title as exam_title,
        e.duration_minutes,
        COUNT(DISTINCT sa.id) as questions_answered
      FROM exam_attempts ea
      JOIN users u ON ea.student_id = u.id
      JOIN exams e ON ea.exam_id = e.id
      LEFT JOIN student_answers sa ON ea.id = sa.exam_attempt_id
      GROUP BY ea.id, u.name, u.email, e.title, e.duration_minutes
      ORDER BY ea.end_time DESC NULLS LAST, ea.start_time DESC
      LIMIT 100
    `)

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get screen captures for a student attempt
router.get("/exam-attempt/:attemptId/captures", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, capture_data, captured_at FROM screen_captures WHERE exam_attempt_id = $1 ORDER BY captured_at ASC",
      [req.params.attemptId],
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get violations for a student attempt
router.get("/exam-attempt/:attemptId/violations", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT violation_type, description, created_at FROM violation_logs WHERE exam_attempt_id = $1 ORDER BY created_at DESC",
      [req.params.attemptId],
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get exams created by admin - FIXED: Use admin_id instead of created_by
router.get("/exams/:adminId", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM exams WHERE admin_id = $1 ORDER BY created_at DESC", [
      req.params.adminId,
    ])
    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get re-attempt requests
router.get("/reattempt-requests", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
        rr.*,
        u.name as student_name,
        u.email as student_email,
        e.title as exam_title
      FROM reattempt_requests rr
      JOIN users u ON rr.student_id = u.id
      JOIN exams e ON rr.exam_id = e.id
      ORDER BY rr.created_at DESC`,
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Approve/Reject re-attempt request
router.post("/reattempt-requests/:requestId/respond", async (req, res) => {
  try {
    const { requestId } = req.params
    const { action, admin_response } = req.body

    if (!action || !["approve", "reject"].includes(action)) {
      return res.status(400).json({ error: "Invalid action. Must be 'approve' or 'reject'" })
    }

    const requestResult = await pool.query("SELECT * FROM reattempt_requests WHERE id = $1", [requestId])

    if (requestResult.rows.length === 0) {
      return res.status(404).json({ error: "Request not found" })
    }

    const request = requestResult.rows[0]

    if (action === "approve") {
      await pool.query(
        "UPDATE student_exam_assignments SET can_reattempt = true WHERE exam_id = $1 AND student_id = $2",
        [request.exam_id, request.student_id],
      )
    }

    const result = await pool.query(
      "UPDATE reattempt_requests SET status = $1, admin_response = $2, updated_at = NOW() WHERE id = $3 RETURNING *",
      [action === "approve" ? "approved" : "rejected", admin_response || "", requestId],
    )

    res.json({ message: `Request ${action}d`, request: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get live stream data for an attempt
router.get("/exam/attempt/:attemptId/stream", async (req, res) => {
  try {
    const { attemptId } = req.params
    const { limit = 10 } = req.query

    const result = await pool.query(
      "SELECT * FROM camera_streams WHERE exam_attempt_id = $1 ORDER BY created_at DESC LIMIT $2",
      [attemptId, limit],
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get detailed exam analytics for a student
router.get("/exam/:examId/student/:studentId/analytics", async (req, res) => {
  try {
    const { examId, studentId } = req.params

    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuidRegex.test(examId) || !uuidRegex.test(studentId)) {
      return res.status(400).json({ error: "Invalid ID format" })
    }

    // Get the most recent attempt
    const attemptResult = await pool.query(
      `SELECT * FROM exam_attempts 
       WHERE exam_id = $1 AND student_id = $2 
       ORDER BY end_time DESC NULLS LAST, start_time DESC 
       LIMIT 1`,
      [examId, studentId],
    )

    if (attemptResult.rows.length === 0) {
      return res.status(404).json({
        error: "No exam attempt found for this student",
        examId,
        studentId,
      })
    }

    const attempt = attemptResult.rows[0]

    // Get all questions for the exam
    const questionsResult = await pool.query("SELECT * FROM questions WHERE exam_id = $1 ORDER BY id", [examId])

    if (questionsResult.rows.length === 0) {
      return res.json({
        attempt,
        analytics: [],
        message: "No questions found for this exam",
      })
    }

    // Build analytics for each question
    const analytics = await Promise.all(
      questionsResult.rows.map(async (q) => {
        const answerResult = await pool.query(
          "SELECT * FROM student_answers WHERE exam_attempt_id = $1 AND question_id = $2",
          [attempt.id, q.id],
        )

        let correctAnswer = null
        const studentAnswer = answerResult.rows[0]?.answer_text || null
        let isCorrect = false

        if (q.question_type === "mcq") {
          const correctOption = await pool.query(
            "SELECT id, option_text FROM mcq_options WHERE question_id = $1 AND is_correct = true LIMIT 1",
            [q.id],
          )

          if (correctOption.rows.length > 0) {
            correctAnswer = correctOption.rows[0].option_text
            isCorrect = correctAnswer === studentAnswer
          }
        }

        return {
          questionId: q.id,
          question: q.question_text,
          questionType: q.question_type,
          studentAnswer,
          correctAnswer,
          isCorrect,
          points: q.points || 0,
        }
      }),
    )

    res.json({
      attempt,
      analytics,
      summary: {
        totalQuestions: analytics.length,
        answered: analytics.filter((a) => a.studentAnswer !== null).length,
        correct: analytics.filter((a) => a.isCorrect).length,
      },
    })
  } catch (error) {
    res.status(500).json({
      error: error.message,
      details: "Check server logs for more information",
    })
  }
})

// Get all exam assignments - UPDATED
router.get("/exam-assignments", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        sea.id,
        sea.exam_id,
        sea.student_id,
        sea.access_link,
        sea.can_reattempt,
        sea.is_active,
        e.title as exam_title,
        e.created_at as assigned_at,
        u.name as student_name,
        u.email as student_email
      FROM student_exam_assignments sea
      JOIN exams e ON sea.exam_id = e.id
      JOIN users u ON sea.student_id = u.id
      ORDER BY e.created_at DESC
    `)
    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Deactivate/Activate exam assignment
router.put("/exam-assignment/:assignmentId/toggle", async (req, res) => {
  try {
    const { assignmentId } = req.params
    const { is_active } = req.body

    const result = await pool.query("UPDATE student_exam_assignments SET is_active = $1 WHERE id = $2 RETURNING *", [
      is_active,
      assignmentId,
    ])

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Assignment not found" })
    }

    res.json({
      message: `Assignment ${is_active ? "activated" : "deactivated"}`,
      assignment: result.rows[0],
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Delete exam assignment
router.delete("/exam-assignment/:assignmentId", async (req, res) => {
  try {
    const { assignmentId } = req.params

    await pool.query("DELETE FROM student_exam_assignments WHERE id = $1", [assignmentId])

    res.json({ message: "Assignment deleted successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

router.delete("/student/:studentId", async (req, res) => {
  try {
    const { studentId } = req.params

    // Check if student exists
    const studentCheck = await pool.query("SELECT * FROM users WHERE id = $1", [studentId])

    if (studentCheck.rows.length === 0) {
      return res.status(404).json({ error: "Student not found" })
    }

    // Delete all related data in order (respect foreign keys)
    // 1. Delete screen captures
    await pool.query(
      "DELETE FROM screen_captures WHERE exam_attempt_id IN (SELECT id FROM exam_attempts WHERE student_id = $1)",
      [studentId],
    )

    // 2. Delete video recordings
    await pool.query(
      "DELETE FROM video_recordings WHERE exam_attempt_id IN (SELECT id FROM exam_attempts WHERE student_id = $1)",
      [studentId],
    )

    // 3. Delete camera streams
    await pool.query(
      "DELETE FROM camera_streams WHERE exam_attempt_id IN (SELECT id FROM exam_attempts WHERE student_id = $1)",
      [studentId],
    )

    // 4. Delete violation logs
    await pool.query(
      "DELETE FROM violation_logs WHERE exam_attempt_id IN (SELECT id FROM exam_attempts WHERE student_id = $1)",
      [studentId],
    )

    // 5. Delete student answers
    await pool.query(
      "DELETE FROM student_answers WHERE exam_attempt_id IN (SELECT id FROM exam_attempts WHERE student_id = $1)",
      [studentId],
    )

    // 6. Delete exam attempts
    await pool.query("DELETE FROM exam_attempts WHERE student_id = $1", [studentId])

    // 7. Delete reattempt requests
    await pool.query("DELETE FROM reattempt_requests WHERE student_id = $1", [studentId])

    // 8. Delete exam assignments
    await pool.query("DELETE FROM student_exam_assignments WHERE student_id = $1", [studentId])

    // 9. Delete the student
    await pool.query("DELETE FROM users WHERE id = $1", [studentId])

    res.json({ message: "Student and all associated data deleted successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Delete exam attempt
router.delete("/exam-attempt/:attemptId", async (req, res) => {
  try {
    const { attemptId } = req.params

    // Check if attempt exists
    const attemptCheck = await pool.query("SELECT * FROM exam_attempts WHERE id = $1", [attemptId])

    if (attemptCheck.rows.length === 0) {
      return res.status(404).json({ error: "Exam attempt not found" })
    }

    const attempt = attemptCheck.rows[0]

    // Delete related data first (respect foreign keys)

    // Delete screen captures for this attempt
    await pool.query("DELETE FROM screen_captures WHERE exam_attempt_id = $1", [attemptId])

    // Delete video recordings for this attempt
    await pool.query("DELETE FROM video_recordings WHERE exam_attempt_id = $1", [attemptId])

    // Delete camera streams for this attempt
    await pool.query("DELETE FROM camera_streams WHERE exam_attempt_id = $1", [attemptId])

    // Delete violation logs for this attempt
    await pool.query("DELETE FROM violation_logs WHERE exam_attempt_id = $1", [attemptId])

    // Delete student answers for this attempt
    await pool.query("DELETE FROM student_answers WHERE exam_attempt_id = $1", [attemptId])

    // Delete the exam attempt
    await pool.query("DELETE FROM exam_attempts WHERE id = $1", [attemptId])

    // Re-enable reattempt for the student
    await pool.query(
      `UPDATE student_exam_assignments 
       SET can_reattempt = true 
       WHERE exam_id = $1 AND student_id = $2`,
      [attempt.exam_id, attempt.student_id],
    )

    res.json({ message: "Exam attempt deleted successfully" })
  } catch (error) {
    console.error("[v0] Error deleting exam attempt:", error)
    res.status(500).json({ error: error.message })
  }
})

export default router
