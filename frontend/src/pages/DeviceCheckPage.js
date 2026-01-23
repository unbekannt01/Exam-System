/* eslint-disable no-unused-vars */
"use client"

import { useState, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { checkMediaDeviceSupport, generateDiagnosticReport, isReadyForExam } from "../utils/deviceDiagnostics"
import "./DeviceCheckPage.css"

function DeviceCheckPage() {
  const [checking, setChecking] = useState(false)
  const [results, setResults] = useState(null)
  const [report, setReport] = useState("")
  const navigate = useNavigate()

  const runDiagnostics = async () => {
    setChecking(true)
    console.log("[v0] Starting device diagnostics...")

    const diagResults = await checkMediaDeviceSupport()
    setResults(diagResults)

    const diagReport = generateDiagnosticReport(diagResults)
    setReport(diagReport)

    console.log("[v0] Diagnostics complete:\n", diagReport)
    setChecking(false)
  }

  useEffect(() => {
    // Auto-run diagnostics on load
    runDiagnostics()
  }, [])

  const ready = results && isReadyForExam(results)

  return (
    <div className="device-check-container">
      <div className="device-check-card">
        <div className="check-header">
          <h1>System Check</h1>
          <p>Verifying your devices before starting the exam</p>
        </div>

        {checking && (
          <div className="checking-state">
            <div className="spinner"></div>
            <p>Checking your devices...</p>
          </div>
        )}

        {results && !checking && (
          <>
            <div className="results-grid">
              <div className={`check-item ${results.browser ? "pass" : "fail"}`}>
                <div className="check-icon">{results.browser ? "✓" : "✗"}</div>
                <div className="check-label">Browser Support</div>
              </div>

              <div className={`check-item ${results.camera ? "pass" : "fail"}`}>
                <div className="check-icon">{results.camera ? "✓" : "✗"}</div>
                <div className="check-label">Camera</div>
              </div>

              <div className={`check-item ${results.microphone ? "pass" : "fail"}`}>
                <div className="check-icon">{results.microphone ? "✓" : "✗"}</div>
                <div className="check-label">Microphone</div>
              </div>

              <div className={`check-item ${results.screenShare ? "pass" : "fail"}`}>
                <div className="check-icon">{results.screenShare ? "✓" : "✗"}</div>
                <div className="check-label">Screen Sharing</div>
              </div>
            </div>

            {results.errors.length > 0 && (
              <div className="errors-section">
                <h3>Issues Found:</h3>
                <ul>
                  {results.errors.map((error, idx) => (
                    <li key={idx}>
                      <span className="error-icon">⚠️</span>
                      {error}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {results.errors.length === 0 && (
              <div className="success-section">
                <div className="success-icon">✓</div>
                <p>All devices are working correctly!</p>
              </div>
            )}

            <div className="troubleshooting-section">
              <h3>Troubleshooting Tips:</h3>
              <ul>
                <li>Make sure camera/microphone are not being used by another application</li>
                <li>Check that your browser has permission to access camera and microphone</li>
                <li>Try refreshing the page if devices are not detected</li>
                <li>For screen sharing, you need to select which screen/window to share</li>
                <li>On some devices, camera may require HTTPS (except localhost)</li>
              </ul>
            </div>

            <div className="action-buttons">
              <button onClick={runDiagnostics} className="btn-retry">
                🔄 Re-check Devices
              </button>

              {ready && (
                <button onClick={() => navigate("/student")} className="btn-continue">
                  ✓ Continue to Exam
                </button>
              )}

              {!ready && (
                <button className="btn-continue disabled" disabled>
                  Fix issues above to continue
                </button>
              )}
            </div>
          </>
        )}
      </div>

      <div className="device-check-footer">
        <p>Having issues? Try:</p>
        <ul>
          <li>Using a different browser (Chrome/Edge recommended)</li>
          <li>Closing other applications using camera/microphone</li>
          <li>Checking system settings for camera/microphone permissions</li>
        </ul>
      </div>
    </div>
  )
}

export default DeviceCheckPage
