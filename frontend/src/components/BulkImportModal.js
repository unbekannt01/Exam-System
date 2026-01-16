"use client"

import { useState } from "react"
import axios from "axios"
import "../styles/BulkImportModal.css"

function BulkImportModal({ examId, token, onClose, onSuccess, API_URL }) {
  const [importMethod, setImportMethod] = useState("paste")
  const [csvData, setCsvData] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [preview, setPreview] = useState([])
  const [successCount, setSuccessCount] = useState(0)
  const [importStarted, setImportStarted] = useState(false)

  const downloadTemplate = () => {
    const template = `question_text,question_type,points,option1,option2,option3,option4,correct_answer
"What is the capital of France?",mcq,2,Paris,London,Berlin,Madrid,1
"What is the largest planet in our solar system?",mcq,3,Jupiter,Saturn,Neptune,Earth,1
"Which gas do plants primarily use for photosynthesis?",mcq,2,Oxygen,Carbon Dioxide,Nitrogen,Hydrogen,2
"Explain the process of photosynthesis",descriptive,5,,,,
"Write a function to calculate factorial in any language",coding,10,,,,,`

    const element = document.createElement("a")
    element.setAttribute("href", "data:text/csv;charset=utf-8," + encodeURIComponent(template))
    element.setAttribute("download", "questions_template.csv")
    element.style.display = "none"
    document.body.appendChild(element)
    element.click()
    document.body.removeChild(element)
  }

  const parseCSV = (data) => {
    try {
      const lines = data.trim().split("\n")
      if (lines.length < 2) {
        throw new Error("CSV must contain header and at least one data row")
      }

      const questions = []

      for (let i = 1; i < lines.length; i++) {
        if (lines[i].trim() === "") continue

        const row = parseCSVLine(lines[i])

        if (row.length < 3) {
          throw new Error(`Row ${i + 1}: Incomplete data`)
        }

        const question = {
          question_text: row[0]?.trim() || "",
          question_type: (row[1]?.trim() || "descriptive").toLowerCase(),
          points: parseInt(row[2]?.trim() || "1") || 1,
          mcq_options: [row[3]?.trim() || "", row[4]?.trim() || "", row[5]?.trim() || "", row[6]?.trim() || ""],
          correct_answer: row[7]?.trim() || "1",
        }

        // Validation
        if (!question.question_text) {
          throw new Error(`Row ${i + 1}: Question text is required`)
        }

        if (!["mcq", "descriptive", "coding"].includes(question.question_type)) {
          throw new Error(`Row ${i + 1}: Invalid question type. Use: mcq, descriptive, or coding`)
        }

        if (question.points < 1 || question.points > 100) {
          throw new Error(`Row ${i + 1}: Points must be between 1 and 100`)
        }

        if (question.question_type === "mcq") {
          const hasAllOptions = question.mcq_options.every((opt) => opt.length > 0)
          if (!hasAllOptions) {
            throw new Error(`Row ${i + 1}: MCQ requires all 4 options to be filled`)
          }
          const correctAns = Number(question.correct_answer)
          if (![1, 2, 3, 4].includes(correctAns)) {
            throw new Error(`Row ${i + 1}: correct_answer must be 1, 2, 3, or 4`)
          }
        }

        questions.push(question)
      }

      return questions
    } catch (err) {
      throw new Error(err.message)
    }
  }

  // Helper function to parse CSV line with quoted fields
  const parseCSVLine = (line) => {
    const result = []
    let current = ""
    let insideQuotes = false

    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      const nextChar = line[i + 1]

      if (char === '"') {
        if (insideQuotes && nextChar === '"') {
          current += '"'
          i++
        } else {
          insideQuotes = !insideQuotes
        }
      } else if (char === "," && !insideQuotes) {
        result.push(current)
        current = ""
      } else {
        current += char
      }
    }

    result.push(current)
    return result
  }

  // Handle paste or file upload
  const handleDataInput = (e) => {
    const data = importMethod === "paste" ? csvData : e.target.value
    setCsvData(data)
    setError("")
    setPreview([])

    if (data.trim()) {
      try {
        const parsed = parseCSV(data)
        setPreview(parsed)
        setError("")
      } catch (err) {
        setError(err.message)
        setPreview([])
      }
    }
  }

  // Handle file upload
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (event) => {
      const data = event.target.result
      setCsvData(data)
      try {
        const parsed = parseCSV(data)
        setPreview(parsed)
        setError("")
      } catch (err) {
        setError(err.message)
        setPreview([])
      }
    }
    reader.readAsText(file)
  }

  // Submit bulk import
  const handleSubmit = async () => {
    if (!examId) {
      setError("No exam selected")
      setLoading(false)
      setImportStarted(false)
      return
    }

    if (preview.length === 0) {
      setError("No valid questions to import")
      return
    }

    setLoading(true)
    setImportStarted(true)

    try {
      const response = await axios.post(
        `${API_URL}/api/exams/${examId}/questions/bulk`,
        { questions: preview },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      )

      setSuccessCount(response.data.count)

      // Keep showing success message for 2 seconds before closing
      setTimeout(() => {
        onSuccess()
        setImportStarted(false)
        onClose()
      }, 2000)
    } catch (err) {
      setError(err.response?.data?.error || "Error importing questions. Check console for details.")
      setLoading(false)
      setImportStarted(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Bulk Import Questions</h2>
          <button className="modal-close" onClick={onClose} disabled={loading}>
            ×
          </button>
        </div>

        <div className="modal-body">
          {successCount > 0 && importStarted === false ? (
            <div className="success-message">
              <div className="success-icon">✓</div>
              <h3>Import Successful!</h3>
              <p>{successCount} questions added to the exam</p>
            </div>
          ) : (
            <>
              <div className="import-method-selector">
                <label>
                  <input
                    type="radio"
                    value="paste"
                    checked={importMethod === "paste"}
                    onChange={(e) => {
                      setImportMethod(e.target.value)
                      setCsvData("")
                      setPreview([])
                      setError("")
                    }}
                    disabled={loading}
                  />
                  <span>Paste CSV Data</span>
                </label>
                <label>
                  <input
                    type="radio"
                    value="file"
                    checked={importMethod === "file"}
                    onChange={(e) => {
                      setImportMethod(e.target.value)
                      setCsvData("")
                      setPreview([])
                      setError("")
                    }}
                    disabled={loading}
                  />
                  <span>Upload CSV File</span>
                </label>
              </div>

              <div className="import-content">
                {importMethod === "paste" ? (
                  <div className="paste-section">
                    <label>Paste your CSV data here:</label>
                    <textarea
                      value={csvData}
                      onChange={(e) => {
                        setCsvData(e.target.value)
                        handleDataInput(e)
                      }}
                      placeholder={`question_text,question_type,points,option1,option2,option3,option4,correct_answer\n"What is...?",mcq,2,Option A,Option B,Option C,Option D,1`}
                      disabled={loading}
                    />
                  </div>
                ) : (
                  <div className="file-section">
                    <label>Upload CSV File:</label>
                    <div className="file-input-wrapper">
                      <input type="file" accept=".csv" onChange={handleFileUpload} disabled={loading} />
                      <div className="file-content">
                        <span className="file-icon">📁</span>
                        <span>Click to select CSV file</span>
                      </div>
                    </div>
                  </div>
                )}

                <button className="template-btn" onClick={downloadTemplate} disabled={loading}>
                  📥 Download CSV Template
                </button>

                {error && <div className="error-message">{error}</div>}

                {preview.length > 0 && (
                  <div className="preview-section">
                    <h4>Preview ({preview.length} questions)</h4>
                    <div className="preview-list">
                      {preview.map((q, idx) => (
                        <div key={idx} className="preview-item">
                          <div className="preview-number">{idx + 1}</div>
                          <div className="preview-details">
                            <p className="preview-question">{q.question_text}</p>
                            <div className="preview-meta">
                              <span className="badge">{q.question_type.toUpperCase()}</span>
                              <span className="badge points">{q.points} pts</span>
                              {q.question_type === "mcq" && (
                                <span className="badge correct">Ans: {q.correct_answer}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {successCount === 0 && (
          <div className="modal-footer">
            <button className="btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button className="btn-primary" onClick={handleSubmit} disabled={loading || preview.length === 0}>
              {loading ? "Importing..." : `Import ${preview.length} Questions`}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default BulkImportModal
