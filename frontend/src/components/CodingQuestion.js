"use client";

import { useState } from "react";
import { compileAndRun } from "../utils/codeCompiler";
import "./CodingQuestion.css";

function CodingQuestion({ question, answer, onAnswerChange }) {
  const [output, setOutput] = useState("");
  const [testResults, setTestResults] = useState([]);
  const [running, setRunning] = useState(false);
  const [language, setLanguage] = useState(question.language || "javascript");
  const [activeTab, setActiveTab] = useState("output");

  const handleRunCode = async () => {
    if (!answer.trim()) {
      setOutput("Please write some code first!");
      return;
    }

    setRunning(true);
    setActiveTab("output");

    try {
      const result = await compileAndRun(
        answer,
        language,
        question.test_cases || [],
      );
      setOutput(result.output);
      setTestResults(result.testResults);

      if (result.errorMessage) {
        setOutput(`❌ Runtime Error:\n${result.errorMessage}`);
      }
    } catch (error) {
      setOutput(`Error: ${error.message}`);
    }

    setRunning(false);
  };

  const handleLanguageChange = (e) => {
    setLanguage(e.target.value);
    setOutput("");
    setTestResults([]);
  };

  const passedTests = testResults.filter((t) => t.passed).length;
  const totalTests = testResults.length;

  return (
    <div className="coding-question">
      <div className="question-text">{question.question_text}</div>
      <div className="coding-editor-wrapper">
        <div className="editor-header">
          <div className="header-left">
            <span className="editor-title">Code Editor</span>
            <select
              value={language}
              onChange={handleLanguageChange}
              className="language-selector"
            >
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="java">Java</option>
              <option value="cpp">C++</option>
              <option value="csharp">C#</option>
              <option value="go">Go</option>
            </select>
          </div>
          <div className="header-right">
            {testResults.length > 0 && (
              <div
                className={`test-badge ${passedTests === totalTests ? "passed" : "failed"}`}
              >
                {passedTests}/{totalTests} tests passed
              </div>
            )}
          </div>
        </div>

        <textarea
          className="code-textarea"
          value={answer}
          onChange={(e) => onAnswerChange(e.target.value)}
          placeholder={`Write your ${language} code here...\n\n// Example:\nfunction solution(n) {\n  return n * 2;\n}`}
          spellCheck="false"
        />
      </div>

      <div className="test-cases-section">
        {question.test_cases && question.test_cases.length > 0 && (
          <div className="test-cases-display">
            <h4>📋 Sample Test Cases</h4>
            <div className="test-cases-list">
              {question.test_cases
                .filter((tc) => tc.is_sample)
                .map((tc, idx) => (
                  <div key={idx} className="test-case-item">
                    <details>
                      <summary className="test-case-summary">
                        <span className="test-case-number">Test {idx + 1}</span>
                        <span className="test-case-arrow">▶</span>
                      </summary>
                      <div className="test-case-content">
                        <div className="test-section">
                          <strong>Input:</strong>
                          <pre className="test-code">{tc.input}</pre>
                        </div>
                        <div className="test-section">
                          <strong>Expected Output:</strong>
                          <pre className="test-code">{tc.expected_output}</pre>
                        </div>
                      </div>
                    </details>
                  </div>
                ))}
            </div>
          </div>
        )}

        <div className="run-button-container">
          <button
            onClick={handleRunCode}
            className={`run-code-btn ${running ? "running" : ""}`}
            disabled={running}
          >
            {running ? (
              <>
                <span className="spinner-mini"></span> Running...
              </>
            ) : (
              <>▶ Run Code</>
            )}
          </button>
        </div>
      </div>

      {(output || testResults.length > 0) && (
        <div className="results-container">
          <div className="results-tabs">
            <button
              className={`tab-btn ${activeTab === "output" ? "active" : ""}`}
              onClick={() => setActiveTab("output")}
            >
              Output
            </button>
            {testResults.length > 0 && (
              <button
                className={`tab-btn ${activeTab === "tests" ? "active" : ""}`}
                onClick={() => setActiveTab("tests")}
              >
                Test Results ({passedTests}/{totalTests})
              </button>
            )}
          </div>

          {activeTab === "output" && output && (
            <div className="output-container">
              <pre className="output-display">{output}</pre>
            </div>
          )}

          {activeTab === "tests" && testResults.length > 0 && (
            <div className="test-results-container">
              {testResults.map((result, idx) => (
                <div
                  key={idx}
                  className={`test-result ${result.status.toLowerCase()}`}
                >
                  <div className="test-result-header">
                    <span className="test-number">Test {idx + 1}</span>
                    <span
                      className={`status-badge ${result.passed ? "passed" : "failed"}`}
                    >
                      {result.status}
                    </span>
                  </div>
                  <div className="test-result-body">
                    <div className="result-input">
                      <strong>Input:</strong>
                      <pre>{result.input}</pre>
                    </div>
                    <div className="result-expected">
                      <strong>Expected:</strong>
                      <pre>{result.expected}</pre>
                    </div>
                    <div
                      className={`result-actual ${result.passed ? "correct" : "incorrect"}`}
                    >
                      <strong>Got:</strong>
                      <pre>{result.actual}</pre>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default CodingQuestion;
