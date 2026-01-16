import express from "express"
import { verifyToken } from "../middleware/auth.middleware.js"
import pool from "../config/database.js"

const router = express.Router()

// Create exam (admin only)
router.post("/", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can create exams" })
    }

    const { title, description, duration_minutes, passing_score } = req.body

    // Validate required fields
    if (!title || !duration_minutes) {
      return res.status(400).json({ error: "Title and duration are required" })
    }

    const result = await pool.query(
      `INSERT INTO exams (id, title, description, admin_id, duration_minutes, passing_score, status) 
       VALUES (uuid_generate_v4(), $1, $2, $3, $4, $5, 'draft') 
       RETURNING *`,
      [title, description || "", req.user.id, duration_minutes, passing_score || 0],
    )

    res.json({ message: "Exam created", exam: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get all exams
router.get("/", verifyToken, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM exams ORDER BY created_at DESC")
    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get exam by ID with questions
router.get("/:id", verifyToken, async (req, res) => {
  try {
    const examResult = await pool.query("SELECT * FROM exams WHERE id = $1", [req.params.id])
    if (examResult.rows.length === 0) {
      return res.status(404).json({ error: "Exam not found" })
    }

    const questionsResult = await pool.query("SELECT * FROM questions WHERE exam_id = $1 ORDER BY id", [req.params.id])

    const questions = await Promise.all(
      questionsResult.rows.map(async (q) => {
        if (q.question_type === "mcq") {
          const optionsResult = await pool.query("SELECT * FROM mcq_options WHERE question_id = $1 ORDER BY id", [q.id])
          return { ...q, options: optionsResult.rows }
        }
        return q
      }),
    )

    res.json({ ...examResult.rows[0], questions })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Get exam questions
router.get("/:id/questions", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, question_text, question_type, points FROM questions WHERE exam_id = $1 ORDER BY id",
      [req.params.id],
    )

    const questions = await Promise.all(
      result.rows.map(async (q) => {
        if (q.question_type === "mcq") {
          const optionsResult = await pool.query("SELECT * FROM mcq_options WHERE question_id = $1 ORDER BY id", [q.id])
          return { ...q, options: optionsResult.rows }
        }
        return q
      }),
    )

    res.json(questions)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Bulk add questions
router.post("/:id/questions/bulk", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can add questions" })
    }

    const examId = req.params.id
    const { questions } = req.body

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: "Questions array is required and cannot be empty" })
    }

    // Validate each question
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i]
      if (!q.question_text) {
        return res.status(400).json({
          error: `Question ${i + 1}: Missing required fields (question_text)`,
        })
      }
      q.points = Number.parseInt(q.points) || 1
      if (isNaN(q.points) || q.points < 1 || q.points > 100) {
        return res.status(400).json({
          error: `Question ${i + 1}: Points must be between 1 and 100`,
        })
      }
      if (q.question_type === "mcq") {
        if (!q.mcq_options || q.mcq_options.length !== 4) {
          return res.status(400).json({
            error: `Question ${i + 1}: MCQ questions require exactly 4 options`,
          })
        }
        if (!q.correct_answer || ![1, 2, 3, 4].includes(Number(q.correct_answer))) {
          return res.status(400).json({
            error: `Question ${i + 1}: correct_answer must be 1, 2, 3, or 4`,
          })
        }
      }
    }

    const addedQuestions = []

    // Insert all questions
    for (const q of questions) {
      const result = await pool.query(
        `INSERT INTO questions (id, exam_id, question_text, question_type, points) 
         VALUES (uuid_generate_v4(), $1, $2, $3, $4) 
         RETURNING *`,
        [examId, q.question_text, q.question_type || "descriptive", q.points],
      )

      const questionId = result.rows[0].id
      addedQuestions.push(result.rows[0])

      // Handle MCQ options
      if (q.question_type === "mcq" && q.mcq_options && q.mcq_options.length > 0) {
        for (let i = 0; i < q.mcq_options.length; i++) {
          const isCorrect = Number(q.correct_answer) === i + 1
          await pool.query(
            `INSERT INTO mcq_options (id, question_id, option_text, is_correct) 
             VALUES (uuid_generate_v4(), $1, $2, $3)`,
            [questionId, q.mcq_options[i], isCorrect],
          )
        }
      }
    }

    res.json({
      message: `Successfully added ${addedQuestions.length} questions`,
      count: addedQuestions.length,
      questions: addedQuestions,
    })
  } catch (error) {
    res.status(500).json({ error: "Internal server error: " + error.message })
  }
})

// Add single question
router.post("/:id/questions", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can add questions" })
    }

    const examId = req.params.id
    const { question_text, question_type, points, mcq_options, correct_answer } = req.body

    if (!question_text) {
      return res.status(400).json({ error: "Question text is required" })
    }

    // Insert the question
    const result = await pool.query(
      `INSERT INTO questions (id, exam_id, question_text, question_type, points) 
       VALUES (uuid_generate_v4(), $1, $2, $3, $4) 
       RETURNING *`,
      [examId, question_text, question_type || "descriptive", points || 1],
    )

    const questionId = result.rows[0].id

    // Handle MCQ options
    if (question_type === "mcq" && mcq_options && mcq_options.length > 0) {
      for (let i = 0; i < mcq_options.length; i++) {
        const isCorrect = correct_answer === String(i + 1)
        await pool.query(
          `INSERT INTO mcq_options (id, question_id, option_text, is_correct) 
           VALUES (uuid_generate_v4(), $1, $2, $3)`,
          [questionId, mcq_options[i], isCorrect],
        )
      }
    }

    res.json({
      message: "Question added successfully",
      question: result.rows[0],
    })
  } catch (error) {
    res.status(500).json({ error: "Internal server error" })
  }
})

// Publish exam - FIXED WITH PROPER LOGGING
router.put("/:id/publish", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can publish exams" })
    }

    const examId = req.params.id

    // First check if exam exists and its current status
    const checkResult = await pool.query("SELECT * FROM exams WHERE id = $1", [examId])

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: "Exam not found" })
    }

    // Update the status to published
    const result = await pool.query("UPDATE exams SET status = 'published' WHERE id = $1 RETURNING *", [examId])

    res.json({
      message: "Exam published successfully",
      exam: result.rows[0],
    })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Edit exam
router.put("/:id", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can edit exams" })
    }

    const { title, description, duration_minutes, passing_score } = req.body

    // Check if exam exists
    const checkResult = await pool.query("SELECT status FROM exams WHERE id = $1", [req.params.id])

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: "Exam not found" })
    }

    // Allow editing both draft and published exams
    const result = await pool.query(
      `UPDATE exams 
       SET title = $1, description = $2, duration_minutes = $3, passing_score = $4 
       WHERE id = $5 
       RETURNING *`,
      [title, description, duration_minutes, passing_score, req.params.id],
    )

    res.json({ message: "Exam updated", exam: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Delete exam
router.delete("/:id", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can delete exams" })
    }

    // Check if exam exists and is draft
    const checkResult = await pool.query("SELECT status FROM exams WHERE id = $1", [req.params.id])

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: "Exam not found" })
    }

    if (checkResult.rows[0].status === "published") {
      return res.status(400).json({ error: "Cannot delete published exam" })
    }

    // Delete exam (cascade should handle questions and options)
    await pool.query("DELETE FROM exams WHERE id = $1", [req.params.id])

    res.json({ message: "Exam deleted successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Admin endpoint to get exams by adminId
router.get("/admin/:adminId", verifyToken, async (req, res) => {
  try {
    const { adminId } = req.params

    const result = await pool.query("SELECT * FROM exams WHERE admin_id = $1 ORDER BY created_at DESC", [adminId])

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Admin endpoint to get all attempts for an exam
router.get("/:examId/attempts", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can view attempts" })
    }

    const { examId } = req.params

    const result = await pool.query(
      `SELECT ea.*, u.name, u.email,
              json_build_object('name', u.name, 'email', u.email) as student
       FROM exam_attempts ea
       JOIN users u ON ea.student_id = u.id
       WHERE ea.exam_id = $1
       ORDER BY ea.start_time DESC`,
      [examId],
    )

    res.json(result.rows)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router
