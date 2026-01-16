import express from "express"
import { verifyToken } from "../middleware/auth.middleware.js"
import pool from "../config/database.js"

const router = express.Router()

// Get single question with options
router.get("/:questionId", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can view questions" })
    }

    const { questionId } = req.params

    const questionResult = await pool.query("SELECT * FROM questions WHERE id = $1", [questionId])

    if (questionResult.rows.length === 0) {
      return res.status(404).json({ error: "Question not found" })
    }

    const question = questionResult.rows[0]

    // Get MCQ options if MCQ type
    if (question.question_type === "mcq") {
      const optionsResult = await pool.query(
        "SELECT * FROM mcq_options WHERE question_id = $1 ORDER BY option_order",
        [questionId],
      )
      question.options = optionsResult.rows
    }

    res.json(question)
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Delete question
router.delete("/:questionId", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can delete questions" })
    }

    const { questionId } = req.params

    // Check if exam is draft
    const examCheck = await pool.query("SELECT e.published FROM exams e JOIN questions q ON e.id = q.exam_id WHERE q.id = $1", [questionId])
    if (examCheck.rows.length === 0) {
      return res.status(404).json({ error: "Question not found" })
    }
    if (examCheck.rows[0].published) {
      return res.status(400).json({ error: "Cannot delete questions of published exam" })
    }

    // Delete MCQ options
    await pool.query("DELETE FROM mcq_options WHERE question_id = $1", [questionId])

    // Delete question
    await pool.query("DELETE FROM questions WHERE id = $1", [questionId])

    res.json({ message: "Question deleted successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Update question
router.put("/:questionId", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can update questions" })
    }

    const { questionId } = req.params
    const { question_text, question_type, points, mcq_options, correct_answer } = req.body

    // Check if exam is draft
    const examCheck = await pool.query("SELECT e.published FROM exams e JOIN questions q ON e.id = q.exam_id WHERE q.id = $1", [questionId])
    if (examCheck.rows.length === 0) {
      return res.status(404).json({ error: "Question not found" })
    }
    if (examCheck.rows[0].published) {
      return res.status(400).json({ error: "Cannot edit questions of published exam" })
    }

    const result = await pool.query(
      "UPDATE questions SET question_text = $1, question_type = $2, points = $3 WHERE id = $4 RETURNING *",
      [question_text, question_type, points, questionId],
    )

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Question not found" })
    }

    // Update MCQ options if provided
    if (question_type === "mcq" && mcq_options && Array.isArray(mcq_options)) {
      // Delete existing options
      await pool.query("DELETE FROM mcq_options WHERE question_id = $1", [questionId])

      // Insert new options
      for (let i = 0; i < mcq_options.length; i++) {
        const optionText = mcq_options[i]
        if (optionText && optionText.trim()) {
          const isCorrect = correct_answer === String(i + 1)
          await pool.query(
            "INSERT INTO mcq_options (id, question_id, option_text, is_correct, option_order) VALUES (uuid_generate_v4(), $1, $2, $3, $4)",
            [questionId, optionText.trim(), isCorrect, i + 1],
          )
        }
      }
    }

    res.json({ message: "Question updated successfully", question: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Delete MCQ options for a question
router.delete("/:questionId/options", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can delete options" })
    }

    const { questionId } = req.params
    await pool.query("DELETE FROM mcq_options WHERE question_id = $1", [questionId])
    res.json({ message: "Options deleted successfully" })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

// Add MCQ option
router.post("/:questionId/options", verifyToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Only admins can add options" })
    }

    const { questionId } = req.params
    const { option_text, option_order, is_correct } = req.body

    const result = await pool.query(
      "INSERT INTO mcq_options (id, question_id, option_text, option_order, is_correct) VALUES (uuid_generate_v4(), $1, $2, $3, $4) RETURNING *",
      [questionId, option_text, option_order, is_correct || false],
    )

    res.json({ message: "Option added successfully", option: result.rows[0] })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
})

export default router
