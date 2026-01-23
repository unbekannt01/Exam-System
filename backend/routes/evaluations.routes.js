import express from "express"
import { verifyToken } from "../middleware/auth.middleware.js"
import pool from "../config/database.js"

const router = express.Router()

// Get pending evaluations for admin
router.get("/pending", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can access evaluations" })
    }

    const result = await pool.query(
      `SELECT ea.*, e.title as exam_title, u.first_name, u.last_name, u.email
       FROM exam_attempts ea
       JOIN exams e ON ea.exam_id = e.id
       JOIN users u ON ea.student_id = u.id
       WHERE ea.status = 'submitted' 
       AND ea.has_subjective_answers = true
       ORDER BY ea.submitted_at DESC`,
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get evaluation details for a specific attempt
router.get("/attempt/:attemptId", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can access evaluations" })
    }

    const attemptResult = await pool.query(
      "SELECT * FROM exam_attempts WHERE id = $1",
      [req.params.attemptId],
    )

    if (attemptResult.rows.length === 0) {
      return res.status(404).json({ error: "Exam attempt not found" })
    }

    const attempt = attemptResult.rows[0]

    // Get questions with answers
    const questionsResult = await pool.query(
      `SELECT q.*, a.answer_text 
       FROM questions q
       LEFT JOIN answers a ON q.id = a.question_id AND a.exam_attempt_id = $1
       WHERE q.exam_id = $2
       AND q.question_type IN ('coding', 'descriptive')
       ORDER BY q.id`,
      [req.params.attemptId, attempt.exam_id],
    )

    // Get existing evaluations
    const evalsResult = await pool.query(
      `SELECT * FROM question_evaluations 
       WHERE exam_attempt_id = $1`,
      [req.params.attemptId],
    )

    const evaluations = {}
    evalsResult.rows.forEach((e) => {
      evaluations[e.question_id] = e
    })

    res.json({
      attempt,
      questions: questionsResult.rows,
      evaluations,
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Submit evaluations for an exam attempt
router.post("/submit", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can submit evaluations" })
    }

    const { evaluations } = req.body // Array of evaluation objects

    if (!Array.isArray(evaluations)) {
      return res.status(400).json({ error: "Evaluations must be an array" })
    }

    // Store each evaluation
    const storedEvaluations = []
    for (const evaluation of evaluations) {
      const result = await pool.query(
        `INSERT INTO question_evaluations 
         (id, exam_attempt_id, question_id, admin_id, points_awarded, feedback, status, evaluated_at)
         VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, $6, NOW())
         RETURNING *`,
        [
          evaluation.exam_attempt_id,
          evaluation.question_id,
          req.user.id,
          evaluation.points_awarded || 0,
          evaluation.feedback || "",
          evaluation.status || "evaluated",
        ],
      )
      storedEvaluations.push(result.rows[0])
    }

    // Mark exam attempt as evaluated
    const attemptId = evaluations[0]?.exam_attempt_id
    if (attemptId) {
      await pool.query(
        `UPDATE exam_attempts 
         SET evaluation_status = 'completed', evaluated_at = NOW() 
         WHERE id = $1`,
        [attemptId],
      )
    }

    res.json({
      message: "Evaluations submitted successfully",
      evaluations: storedEvaluations,
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Update individual evaluation
router.put("/:evaluationId", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can update evaluations" })
    }

    const { points_awarded, feedback, status } = req.body

    const result = await pool.query(
      `UPDATE question_evaluations 
       SET points_awarded = $1, feedback = $2, status = $3, evaluated_at = NOW()
       WHERE id = $4 AND admin_id = $5
       RETURNING *`,
      [points_awarded, feedback, status, req.params.evaluationId, req.user.id],
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Evaluation not found" })
    }

    res.json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get evaluation statistics for an exam
router.get("/stats/:examId", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can access statistics" })
    }

    const result = await pool.query(
      `SELECT 
        COUNT(DISTINCT ea.id) as total_attempts,
        COUNT(DISTINCT CASE WHEN ea.evaluation_status = 'completed' THEN ea.id END) as evaluated,
        COUNT(DISTINCT CASE WHEN ea.evaluation_status IS NULL THEN ea.id END) as pending,
        AVG(qe.points_awarded) as avg_score
       FROM exam_attempts ea
       LEFT JOIN question_evaluations qe ON ea.id = qe.exam_attempt_id
       WHERE ea.exam_id = $1`,
      [req.params.examId],
    )

    res.json(result.rows[0])
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router
