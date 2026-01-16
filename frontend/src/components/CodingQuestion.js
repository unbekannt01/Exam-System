"use client"

import { useState } from "react"

function CodingQuestion({ question, answer, onAnswerChange }) {
  const [output, setOutput] = useState("")
  const [running, setRunning] = useState(false)

  const handleRunCode = async () => {
    setRunning(true)
    try {
      // Simulate code execution - in production, use a backend service like Judge0
      const result = eval(answer) // UNSAFE - only for demo
      setOutput(result || "Code executed successfully")
    } catch (error) {
      setOutput(`Error: ${error.message}`)
    }
    setRunning(false)
  }

  return (
    <div className="coding-question">
      <div className="coding-editor">
        <div className="editor-header">
          <span>Code Editor</span>
          <span className="language-tag">JavaScript</span>
        </div>
        <textarea
          className="code-textarea"
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value)}
          placeholder={`Write your code here...\n\n// Example:\nfunction solution(n) {\n  return n * 2;\n}`}
          spellCheck="false"
        />
      </div>

      {question.test_cases && question.test_cases.length > 0 && (
        <div className="test-cases-display">
          <h4>Sample Test Cases</h4>
          <div className="test-cases">
            {question.test_cases
              .filter((tc) => tc.is_sample)
              .map((tc, idx) => (
                <div key={idx} className="test-case-item">
                  <details>
                    <summary>Test Case {idx + 1}</summary>
                    <div className="test-case-content">
                      <div className="test-input">
                        <strong>Input:</strong>
                        <pre>{tc.input}</pre>
                      </div>
                      <div className="test-output">
                        <strong>Expected Output:</strong>
                        <pre>{tc.expected_output}</pre>
                      </div>
                    </div>
                  </details>
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="coding-actions">
        <button onClick={handleRunCode} className="btn btn-secondary" disabled={running}>
          {running ? "Running..." : "Run Code"}
        </button>
      </div>

      {output && (
        <div className="output-container">
          <h4>Output:</h4>
          <pre className="output-display">{output}</pre>
        </div>
      )}
    </div>
  )
}

export default CodingQuestion
