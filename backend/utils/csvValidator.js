export const validateBulkQuestionData = (questions) => {
  const errors = []

  if (!Array.isArray(questions) || questions.length === 0) {
    return { isValid: false, errors: ["Questions array is required and cannot be empty"] }
  }

  questions.forEach((q, index) => {
    const rowNum = index + 1

    // Validate required fields
    if (!q.question_text || q.question_text.trim() === "") {
      errors.push(`Row ${rowNum}: Question text is required`)
    }

    if (!q.points || q.points < 1 || q.points > 100) {
      errors.push(`Row ${rowNum}: Points must be between 1 and 100`)
    }

    // Validate question type
    const validTypes = ["mcq", "descriptive", "coding"]
    if (!validTypes.includes(q.question_type)) {
      errors.push(`Row ${rowNum}: Invalid question type. Use: ${validTypes.join(", ")}`)
    }

    // Validate MCQ specific fields
    if (q.question_type === "mcq") {
      if (!q.mcq_options || q.mcq_options.length !== 4) {
        errors.push(`Row ${rowNum}: MCQ requires exactly 4 options`)
      }

      if (q.mcq_options && q.mcq_options.some((opt) => !opt || opt.trim() === "")) {
        errors.push(`Row ${rowNum}: All 4 MCQ options must be filled`)
      }

      const correctAns = Number(q.correct_answer)
      if (![1, 2, 3, 4].includes(correctAns)) {
        errors.push(`Row ${rowNum}: correct_answer must be 1, 2, 3, or 4`)
      }
    }
  })

  return {
    isValid: errors.length === 0,
    errors,
  }
}

export const transformQuestionForDB = (question) => {
  return {
    question_text: question.question_text.trim(),
    question_type: question.question_type.toLowerCase(),
    points: Math.min(Math.max(Number(question.points), 1), 100),
    mcq_options: question.mcq_options || [],
    correct_answer: String(question.correct_answer || "1"),
  }
}
