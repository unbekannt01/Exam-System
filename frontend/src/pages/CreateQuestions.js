"use client"

import { useState, useEffect } from "react"
import axios from "axios"
import { useParams } from "react-router-dom"
import "./CreateQuestions.css"

function CreateQuestions({ user, onBack }) {
  const { examId } = useParams()
  const [questions, setQuestions] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState(null)
  const [questionType, setQuestionType] = useState("mcq")
  const [questionText, setQuestionText] = useState("")
  const [points, setPoints] = useState(10)
  const [options, setOptions] = useState(["", "", "", ""])
  const [correctOption, setCorrectOption] = useState(0)
  const [testCases, setTestCases] = useState([{ input: "", expected_output: "", is_sample: true }])
  const [loading, setLoading] = useState(false)

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  useEffect(() => {
    fetchQuestions()
  }, [])

  const fetchQuestions = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/exams/${examId}/questions`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setQuestions(response.data)
    } catch (error) {
    }
  }

  const handleAddQuestion = async () => {
    if (!questionText.trim()) {
      alert("Please enter question text")
      return
    }

    setLoading(true)
    try {
      const payload = {
        question_text: questionText,
        question_type: questionType,
        points: points,
      }

      if (questionType === "mcq") {
        if (options.some((opt) => !opt.trim())) {
          alert("Please fill all options")
          setLoading(false)
          return
        }
        payload.mcq_options = options
        payload.correct_answer = (correctOption + 1).toString()
      }

      if (questionType === "coding") {
        if (testCases.some((tc) => !tc.input || !tc.expected_output)) {
          alert("Please fill all test case fields")
          setLoading(false)
          return
        }
        payload.test_cases = testCases
      }

      if (editingQuestion) {
        await axios.put(`${API_URL}/api/questions/${editingQuestion.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        })
        fetchQuestions()
        alert("Question updated successfully!")
      } else {
        await axios.post(`${API_URL}/api/exams/${examId}/questions`, payload, {
          headers: { Authorization: `Bearer ${token}` },
        })
        fetchQuestions()
        alert("Question added successfully!")
      }

      // Reset form
      resetForm()
    } catch (error) {
      alert(error.response?.data?.error || "Error saving question")
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setQuestionText("")
    setPoints(10)
    setOptions(["", "", "", ""])
    setCorrectOption(0)
    setTestCases([{ input: "", expected_output: "", is_sample: true }])
    setShowForm(false)
    setEditingQuestion(null)
  }

  const handleDeleteQuestion = async (questionId) => {
    if (window.confirm("Are you sure you want to delete this question?")) {
      try {
        await axios.delete(`${API_URL}/api/questions/${questionId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        fetchQuestions()
        alert("Question deleted successfully!")
      } catch (error) {
        alert("Error deleting question")
      }
    }
  }

  const editQuestion = (question) => {
    setEditingQuestion(question)
    setQuestionType(question.question_type)
    setQuestionText(question.question_text)
    setPoints(question.points)
    if (question.question_type === "mcq" && question.options) {
      setOptions(question.options.map(opt => opt.option_text))
      const correctIndex = question.options.findIndex(opt => opt.is_correct)
      setCorrectOption(correctIndex)
    }
    // For coding, test cases would need to be loaded separately
    setShowForm(true)
  }

  return (
    <div className="questions-container">
      <div className="questions-header">
        <h2>Add Questions to Exam</h2>
        <button onClick={onBack} className="btn btn-secondary">
          Back
        </button>
      </div>

      {!showForm ? (
        <button onClick={() => setShowForm(true)} className="btn btn-primary">
          Add New Question
        </button>
      ) : (
        <div className="question-form">
          <h3>{editingQuestion ? "Edit Question" : "Create New Question"}</h3>

          <div className="form-group">
            <label>Question Type</label>
            <select value={questionType} onChange={(e) => setQuestionType(e.target.value)}>
              <option value="mcq">Multiple Choice (MCQ)</option>
              <option value="descriptive">Descriptive/Essay</option>
              <option value="coding">Coding</option>
            </select>
          </div>

          <div className="form-group">
            <label>Question Text</label>
            <textarea
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Enter the question text..."
              rows={4}
            />
          </div>

          <div className="form-group">
            <label>Points</label>
            <input type="number" value={points} onChange={(e) => setPoints(Number(e.target.value))} min="1" />
          </div>

          {questionType === "mcq" && (
            <div className="mcq-options">
              <h4>Options</h4>
              {options.map((option, idx) => (
                <div key={idx} className="option-input">
                  <input
                    type="text"
                    value={option}
                    onChange={(e) => {
                      const newOptions = [...options]
                      newOptions[idx] = e.target.value
                      setOptions(newOptions)
                    }}
                    placeholder={`Option ${idx + 1}`}
                  />
                  <label className="correct-label">
                    <input
                      type="radio"
                      name="correct"
                      checked={correctOption === idx}
                      onChange={() => setCorrectOption(idx)}
                    />
                    Correct Answer
                  </label>
                </div>
              ))}
            </div>
          )}

          {questionType === "coding" && (
            <div className="test-cases">
              <h4>Test Cases</h4>
              {testCases.map((tc, idx) => (
                <div key={idx} className="test-case">
                  <div className="test-case-input">
                    <label>Input</label>
                    <textarea
                      value={tc.input}
                      onChange={(e) => {
                        const newCases = [...testCases]
                        newCases[idx].input = e.target.value
                        setTestCases(newCases)
                      }}
                      placeholder="Test input..."
                      rows={3}
                    />
                  </div>
                  <div className="test-case-output">
                    <label>Expected Output</label>
                    <textarea
                      value={tc.expected_output}
                      onChange={(e) => {
                        const newCases = [...testCases]
                        newCases[idx].expected_output = e.target.value
                        setTestCases(newCases)
                      }}
                      placeholder="Expected output..."
                      rows={3}
                    />
                  </div>
                  <label className="sample-label">
                    <input
                      type="checkbox"
                      checked={tc.is_sample}
                      onChange={(e) => {
                        const newCases = [...testCases]
                        newCases[idx].is_sample = e.target.checked
                        setTestCases(newCases)
                      }}
                    />
                    Sample Test Case (visible to students)
                  </label>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setTestCases([...testCases, { input: "", expected_output: "", is_sample: false }])}
                className="btn btn-secondary"
              >
                Add Test Case
              </button>
            </div>
          )}

          <div className="form-actions">
            <button onClick={handleAddQuestion} className="btn btn-primary" disabled={loading}>
              {loading ? (editingQuestion ? "Updating..." : "Adding...") : (editingQuestion ? "Update Question" : "Add Question")}
            </button>
            <button onClick={() => setShowForm(false)} className="btn btn-secondary">
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="questions-list">
        <h3>Questions Added: {questions.length}</h3>
        {questions.length === 0 ? (
          <p>No questions added yet. Create your first question!</p>
        ) : (
          <div className="questions-grid">
            {questions.map((q, idx) => (
              <div key={q.id} className="question-card">
                <div className="question-card-header">
                  <span className="question-number">Q{idx + 1}</span>
                  <span className="question-type-badge">{q.question_type.toUpperCase()}</span>
                  <span className="question-points">{q.points} pts</span>
                </div>
                <p className="question-preview">{q.question_text}</p>
                {q.question_type === "mcq" && (
                  <div className="options-preview">
                    {q.options.map((opt) => (
                      <div key={opt.id} className="option-preview">
                        {opt.is_correct && <span className="correct-mark">✓</span>}
                        {opt.option_text}
                      </div>
                    ))}
                  </div>
                )}
                {q.question_type === "coding" && (
                  <div className="test-cases-preview">
                    <strong>{q.test_cases.length} Test Cases</strong>
                  </div>
                )}
                <div className="question-actions">
                  <button onClick={() => editQuestion(q)} className="btn btn-secondary btn-small">
                    Edit
                  </button>
                  <button onClick={() => handleDeleteQuestion(q.id)} className="btn btn-danger btn-small">
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default CreateQuestions
