/* eslint-disable react-hooks/exhaustive-deps */
"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { useParams, useNavigate } from "react-router-dom"
import axios from "axios"
import MCQQuestion from "../components/MCQQuestion"
import CodingQuestion from "../components/CodingQuestion"
import DescriptiveQuestion from "../components/DescriptiveQuestion"
import FullScreenRecorder from "../utils/fullScreenRecording"
import ExamSuccessModal from "../components/ExamSuccessModal"
import "./ExamPage.css"

function ExamPage({ user }) {
  const [exam, setExam] = useState(null)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [timeLeft, setTimeLeft] = useState(0)
  const [attemptId, setAttemptId] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [flaggedQuestions, setFlaggedQuestions] = useState(new Set())
  const [permissionsGranted, setPermissionsGranted] = useState(false)
  const [showPermissionModal, setShowPermissionModal] = useState(false)
  const [permissionRequestCount, setPermissionRequestCount] = useState(0)
  const [showCountdown, setShowCountdown] = useState(false)
  const [countdown, setCountdown] = useState(10)
  const [examReady, setExamReady] = useState(false)
  const recorderRef = useRef(null)
  const permissionsRef = useRef({})
  const streamsRef = useRef({ screen: null, camera: null, audio: null })

  const { accessLink } = useParams()
  const navigate = useNavigate()
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  // Check if media devices are available
  const checkMediaDevices = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Media devices not supported on this browser")
      }
      return true
    } catch (err) {
      console.error("[v0] Media devices check failed:", err)
      return false
    }
  }, [])

  // Get available video/audio devices
  const getDevices = useCallback(async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const videoDevices = devices.filter((d) => d.kind === "videoinput")
      const audioDevices = devices.filter((d) => d.kind === "audioinput")
      console.log(`[v0] Found ${videoDevices.length} camera(s) and ${audioDevices.length} microphone(s)`)
      return { videoDevices, audioDevices }
    } catch (err) {
      console.error("[v0] Error enumerating devices:", err)
      return { videoDevices: [], audioDevices: [] }
    }
  }, [])

  // Stop all existing streams before requesting new ones
  const stopExistingStreams = useCallback(() => {
    Object.values(streamsRef.current).forEach((stream) => {
      if (stream) {
        stream.getTracks().forEach((track) => {
          track.stop()
        })
      }
    })
    streamsRef.current = { screen: null, camera: null, audio: null }
    console.log("[v0] Stopped all existing streams")
  }, [])

  const requestAllPermissions = useCallback(async () => {
    try {
      // Check if already have all permissions
      if (permissionsRef.current.screenshare && permissionsRef.current.camera && permissionsRef.current.mic) {
        console.log("[v0] All permissions already granted from previous request")
        setPermissionsGranted(true)
        setShowPermissionModal(false)
        setShowCountdown(true)
        return true
      }

      console.log("[v0] Starting permission request sequence")

      // Step 1: Check media devices support
      const devicesAvailable = await checkMediaDevices()
      if (!devicesAvailable) {
        throw new Error("Media devices not supported on this browser/device")
      }

      // Step 2: Check for available devices - camera is required, mic is optional
      const { videoDevices, audioDevices } = await getDevices()
      if (videoDevices.length === 0) {
        throw new Error("No camera found. Please connect a camera and try again.")
      }
      console.log(`[v0] Found ${audioDevices.length} microphone(s) available`)

      // Step 3: Stop any existing streams to avoid conflicts
      stopExistingStreams()

      // Step 4: Request camera first (REQUIRED)
      console.log("[v0] Requesting camera access (required)...")
      let cameraGranted = false
      let micGranted = false

      // Try camera with simple constraints
      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: "user",
          },
        })
        streamsRef.current.camera = videoStream
        cameraGranted = true
        console.log("[v0] Camera permission granted successfully")
      } catch (videoErr) {
        console.error("[v0] Camera permission failed:", videoErr.name, videoErr.message)
        throw new Error(`Camera access failed: ${videoErr.message}. Make sure camera is not in use by another app.`)
      }

      // Step 5: Request microphone (OPTIONAL) - don't fail if this doesn't work
      if (audioDevices.length > 0) {
        console.log("[v0] Requesting microphone access (optional)...")
        try {
          // Try with simple audio constraints first
          const audioStream = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          })
          streamsRef.current.audio = audioStream
          micGranted = true
          console.log("[v0] Microphone permission granted successfully")
        } catch (audioErr) {
          console.warn("[v0] Microphone permission not available:", audioErr.name)
          // Microphone is optional, so we continue without it
          micGranted = false
        }
      } else {
        console.log("[v0] No microphone devices found, skipping microphone request")
      }

      permissionsRef.current.camera = cameraGranted
      permissionsRef.current.mic = micGranted

      // Only camera is required - microphone is optional
      if (!cameraGranted) {
        throw new Error("Camera access is required to proceed with the exam.")
      }

      // Step 5: Request screen share
      console.log("[v0] Requesting screen sharing access...")
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            cursor: "always",
          },
          audio: false,
        })

        streamsRef.current.screen = displayStream
        permissionsRef.current.screenshare = true

        // Stop screen share stream immediately since we'll restart it for recording
        displayStream.getTracks().forEach((track) => track.stop())

        console.log("[v0] Screen sharing permission granted")
      } catch (screenErr) {
        console.error("[v0] Screen sharing permission denied:", screenErr.name)
        throw new Error("Screen sharing access required. Please select a screen to share.")
      }

      // All permissions granted successfully
      console.log("[v0] All permissions granted successfully")
      permissionsRef.current.screenshare = true
      permissionsRef.current.camera = true
      permissionsRef.current.mic = true

      setPermissionsGranted(true)
      setShowPermissionModal(false)
      setShowCountdown(true)
      return true
    } catch (err) {
      console.error("[v0] Permission request failed:", err.message)

      // Provide helpful error messages
      let userMessage = `Permission Error: ${err.message}`

      if (err.name === "NotAllowedError") {
        userMessage += "\n\nMake sure:\n✓ You selected a screen to share\n✓ Camera is not in use by another app\n✓ You clicked 'Allow' in the permission prompt"
      } else if (err.name === "NotFoundError") {
        userMessage += "\n\nNo camera or microphone found. Please connect them and try again."
      }

      // Stop any partial streams on error
      stopExistingStreams()

      alert(userMessage)
      setPermissionRequestCount((prev) => prev + 1)
      setShowPermissionModal(true)
      return false
    }
  }, [checkMediaDevices, getDevices, stopExistingStreams])

  useEffect(() => {
    if (!showCountdown) return

    // Enter fullscreen immediately when countdown starts
    const enterFullscreen = async () => {
      const docElement = document.documentElement
      try {
        if (docElement.requestFullscreen) {
          await docElement.requestFullscreen()
        } else if (docElement.mozRequestFullScreen) {
          await docElement.mozRequestFullScreen()
        } else if (docElement.webkitRequestFullscreen) {
          await docElement.webkitRequestFullscreen()
        } else if (docElement.msRequestFullscreen) {
          await docElement.msRequestFullscreen()
        }
        console.log("[v0] Entered fullscreen mode")
      } catch (err) {
        console.error("[v0] Could not enter fullscreen:", err)
      }
    }

    enterFullscreen()

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          setShowCountdown(false)
          setExamReady(true)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [showCountdown])

  useEffect(() => {
    if (exam && !permissionsGranted && !showPermissionModal) {
      setShowPermissionModal(true)
    }
  }, [exam, permissionsGranted, showPermissionModal])

  useEffect(() => {
    if (!attemptId || submitted || !examReady) return

    const startRecording = () => {
      const docElement = document.documentElement
      if (!document.fullscreenElement) {
        if (docElement.requestFullscreen) {
          docElement.requestFullscreen().catch((err) => {
            console.log("[v0] Fullscreen error:", err)
          })
        } else if (docElement.mozRequestFullScreen) {
          docElement.mozRequestFullScreen()
        } else if (docElement.webkitRequestFullscreen) {
          docElement.webkitRequestFullscreen()
        } else if (docElement.msRequestFullscreen) {
          docElement.msRequestFullscreen()
        }
      }
    }

    const handleRecordingStatus = (status) => {
      console.log("[v0] Recording status:", status.status)
    }

    recorderRef.current = new FullScreenRecorder(handleRecordingStatus)

    // Use stored streams if available
    if (streamsRef.current.screen) {
      console.log("[v0] Using pre-acquired streams for recording")
      recorderRef.current.startRecordingWithStreams(
        streamsRef.current.screen,
        streamsRef.current.camera,
        streamsRef.current.audio,
      )
    } else {
      console.log("[v0] No pre-acquired streams, requesting new ones")
      recorderRef.current.startRecording()
    }

    startRecording()

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !submitted) {
        console.log("[v0] Fullscreen exit detected - re-entering fullscreen")
        setTimeout(() => startRecording(), 100)
      }
    }

    const handleKeyDown = (e) => {
      if (
        (e.altKey && e.key === "Tab") ||
        (e.ctrlKey && e.key === "w") ||
        e.key === "Escape" ||
        e.key === "F11" ||
        e.key === "F12"
      ) {
        e.preventDefault()
        console.log("[v0] Keyboard shortcut blocked:", e.key)
      }
    }

    const handleVisibility = () => {
      if (document.hidden && !submitted) {
        console.log("[v0] Tab switch detected")
        const logViolation = async () => {
          try {
            await axios.post(
              `${API_URL}/api/student/exam/violation`,
              { exam_attempt_id: attemptId, violation_type: "tab_switch" },
              { headers: { Authorization: `Bearer ${token}` } },
            )
          } catch (err) {
            console.error("[v0] Violation log error:", err)
          }
        }
        logViolation()
      }
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange)
    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("visibilitychange", handleVisibility)

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange)
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("visibilitychange", handleVisibility)

      if (document.fullscreenElement) {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => {})
        } else if (document.mozCancelFullScreen) {
          document.mozCancelFullScreen()
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen()
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen()
        }
      }

      if (recorderRef.current && recorderRef.current.getStatus().isRecording) {
        recorderRef.current.stopRecording()
      }
    }
  }, [attemptId, submitted, examReady, API_URL, token])

  useEffect(() => {
    if (!attemptId || submitted || !examReady) return

    let streamInterval = null
    let mediaStream = null
    let videoElement = null

    const setupCameraPreview = async () => {
      try {
        if (streamsRef.current.camera) {
          console.log("[v0] Using pre-acquired camera stream for preview")
          mediaStream = streamsRef.current.camera.clone()
        } else {
          console.log("[v0] Requesting new camera stream for preview")
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "user", width: 640, height: 480 },
            audio: false,
          })
        }

        videoElement = document.createElement("video")
        videoElement.srcObject = mediaStream
        videoElement.autoplay = true
        videoElement.muted = true
        videoElement.playsInline = true
        videoElement.id = "student-camera-preview"

        Object.assign(videoElement.style, {
          position: "fixed",
          bottom: "20px",
          right: "20px",
          width: "200px",
          height: "150px",
          borderRadius: "12px",
          border: "3px solid #1e40af",
          zIndex: "1000",
          objectFit: "cover",
          backgroundColor: "#000",
        })

        const label = document.createElement("div")
        label.id = "camera-label"
        label.innerHTML = "Recording Active"

        Object.assign(label.style, {
          position: "fixed",
          bottom: "180px",
          right: "20px",
          background: "linear-gradient(135deg, #1e40af 0%, #0d9488 100%)",
          color: "#fff",
          padding: "8px 16px",
          borderRadius: "8px",
          fontSize: "12px",
          fontWeight: "600",
          zIndex: "1001",
          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)",
          animation: "pulse 2s infinite",
        })

        document.body.appendChild(videoElement)
        document.body.appendChild(label)

        const style = document.createElement("style")
        style.innerHTML = `
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.7; }
          }
        `
        document.head.appendChild(style)

        streamInterval = setInterval(async () => {
          if (!videoElement || submitted) return

          try {
            const canvas = document.createElement("canvas")
            canvas.width = videoElement.videoWidth || 640
            canvas.height = videoElement.videoHeight || 480
            const ctx = canvas.getContext("2d")
            ctx.drawImage(videoElement, 0, 0)

            const imageData = canvas.toDataURL("image/jpeg", 0.5)

            await axios.post(
              `${API_URL}/api/student/exam/stream`,
              { exam_attempt_id: attemptId, stream_data: imageData },
              { headers: { Authorization: `Bearer ${token}` } },
            )
          } catch (err) {
            console.error("[v0] Stream error:", err.message)
          }
        }, 3000)
      } catch (err) {
        console.error("[v0] Camera access error:", err)
      }
    }

    setupCameraPreview()

    return () => {
      if (streamInterval) clearInterval(streamInterval)
      if (mediaStream) mediaStream.getTracks().forEach((t) => t.stop())
    }
  }, [attemptId, submitted, examReady, API_URL, token])

  useEffect(() => {
    if (!attemptId || !examReady) return

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer)
          handleSubmitExam()
          return 0
        }
        return t - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [attemptId, examReady])

  useEffect(() => {
    return () => {
      document.getElementById("student-camera-preview")?.remove()
      document.getElementById("camera-label")?.remove()
    }
  }, [])

  useEffect(() => {
    if (submitted) {
      document.getElementById("student-camera-preview")?.remove()
      document.getElementById("camera-label")?.remove()
    }
  }, [submitted])

  useEffect(() => {
    if (accessLink) {
      const startExam = async () => {
        try {
          const res = await axios.get(`${API_URL}/api/student/exam/${accessLink}`, {
            headers: { Authorization: `Bearer ${token}` },
          })

          setExam(res.data)
          setTimeLeft(res.data.duration_minutes * 60)
          setLoading(false)

          const attempt = await axios.post(
            `${API_URL}/api/student/exam/${res.data.id}/start`,
            {},
            { headers: { Authorization: `Bearer ${token}` } },
          )

          setAttemptId(attempt.data.attempt.id)
        } catch (error) {
          if (error.response && error.response.status === 403) {
            alert(`Error: ${error.response.data.error}`)
          } else {
            alert("Error loading exam. Please try again.")
          }
          navigate("/student")
        }
      }

      startExam()
    }
  }, [accessLink, navigate, API_URL, token])

  const handleAnswerChange = (id, value) => setAnswers((a) => ({ ...a, [id]: value }))

  const handleFlagQuestion = (questionId) => {
    setFlaggedQuestions((prev) => {
      const newSet = new Set(prev)
      if (newSet.has(questionId)) {
        newSet.delete(questionId)
      } else {
        newSet.add(questionId)
      }
      return newSet
    })
  }

  const handleSubmitExam = useCallback(async () => {
    if (!window.confirm("Are you sure you want to submit the exam?")) return

    try {
      console.log("[v0] Submitting exam with answers:", Object.keys(answers).length)

      // Stop recording before submit
      if (recorderRef.current && recorderRef.current.getStatus().isRecording) {
        recorderRef.current.stopRecording()
      }

      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen()
        } catch (e) {
          console.log("[v0] Could not exit fullscreen:", e)
        }
      }

      const res = await axios.post(
        `${API_URL}/api/student/exam/submit`,
        { answers, exam_id: exam.id },
        { headers: { Authorization: `Bearer ${token}` } },
      )

      console.log("[v0] Exam submitted successfully:", res.data)
      setSubmitted(true)
    } catch (err) {
      console.error("[v0] Submit error:", err.response?.data || err.message)
      alert("Error submitting exam: " + (err.response?.data?.error || err.message))
    }
  }, [answers, exam, API_URL, token])

  const formatTime = (seconds) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
  }

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading exam...</p>
      </div>
    )
  }

  if (showPermissionModal) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          background: "linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)",
          padding: "20px",
        }}
      >
        <div
          style={{
            background: "white",
            padding: "50px",
            borderRadius: "20px",
            maxWidth: "600px",
            textAlign: "center",
            boxShadow: "0 25px 80px rgba(0, 0, 0, 0.25)",
          }}
        >
          <div
            style={{
              fontSize: "3rem",
              marginBottom: "20px",
              color: "#0ea5e9",
            }}
          >
            🔐
          </div>
          <h2 style={{ color: "#0d47a1", marginBottom: "15px", fontSize: "1.8rem", fontWeight: "700" }}>
            Exam Permissions Required
          </h2>
          <p style={{ color: "#555", marginBottom: "25px", lineHeight: "1.6", fontSize: "1rem" }}>
            To ensure exam integrity, we require access to your camera and screen. Microphone is optional.
            {permissionRequestCount > 0 && <span style={{ display: "block", marginTop: "10px" }}>Attempt {permissionRequestCount + 1}</span>}
          </p>
          <div
            style={{
              background: "#f0f9ff",
              padding: "20px",
              borderRadius: "12px",
              marginBottom: "25px",
              fontSize: "14px",
              color: "#333",
              border: "1px solid #0ea5e9",
              textAlign: "left",
            }}
          >
            <strong style={{ color: "#0d47a1", display: "block", marginBottom: "12px" }}>What we need:</strong>
            <ul style={{ margin: "0", paddingLeft: "20px" }}>
              <li style={{ marginBottom: "8px" }}>📷 <strong>Camera (Required):</strong> Identity verification and monitoring</li>
              <li style={{ marginBottom: "8px" }}>🎤 <strong>Microphone (Optional):</strong> Audio monitoring (can be skipped)</li>
              <li style={{ marginBottom: "8px" }}>🖥️ <strong>Screen Share (Required):</strong> Monitor your activity</li>
              <li>🖱️ <strong>Full Screen (Required):</strong> Prevents tab switching and distractions</li>
            </ul>
          </div>
          <div
            style={{
              background: "#fef08a",
              padding: "15px",
              borderRadius: "12px",
              marginBottom: "25px",
              fontSize: "14px",
              color: "#7c2d12",
              border: "1px solid #fbbf24",
            }}
          >
            ⏱️ <strong>Tip:</strong> After permissions are granted, a 10-second countdown begins before the exam starts.
          </div>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
            <button
              onClick={requestAllPermissions}
              style={{
                background: "linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%)",
                color: "white",
                padding: "14px 40px",
                border: "none",
                borderRadius: "10px",
                fontSize: "16px",
                fontWeight: "600",
                cursor: "pointer",
                transition: "transform 0.2s",
              }}
              onMouseEnter={(e) => (e.target.style.transform = "scale(1.05)")}
              onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}
            >
              ✓ Grant Permissions
            </button>
            <button
              onClick={() => navigate("/student")}
              style={{
                background: "#e5e7eb",
                color: "#374151",
                padding: "14px 40px",
                border: "none",
                borderRadius: "10px",
                fontSize: "16px",
                fontWeight: "600",
                cursor: "pointer",
                transition: "transform 0.2s",
              }}
              onMouseEnter={(e) => (e.target.style.transform = "scale(1.05)")}
              onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (showCountdown) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "100vh",
          background: "linear-gradient(135deg, #1e40af 0%, #0d9488 100%)",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            background: "white",
            padding: "60px 80px",
            borderRadius: "20px",
            textAlign: "center",
            boxShadow: "0 25px 80px rgba(0, 0, 0, 0.4)",
          }}
        >
          <h2 style={{ color: "#1e40af", marginBottom: "20px", fontSize: "28px" }}>Exam Starting Soon</h2>
          <div
            style={{
              width: "150px",
              height: "150px",
              borderRadius: "50%",
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              margin: "30px auto",
              boxShadow: "0 10px 40px rgba(102, 126, 234, 0.4)",
            }}
          >
            <span style={{ fontSize: "72px", fontWeight: "700", color: "white" }}>{countdown}</span>
          </div>
          <p style={{ color: "#666", fontSize: "18px", marginTop: "20px" }}>Full screen mode is now active</p>
          <p style={{ color: "#999", fontSize: "14px", marginTop: "10px" }}>
            Please do not exit full screen during the exam
          </p>
        </div>
      </div>
    )
  }

  if (!exam) {
    return (
      <div className="error-container">
        <p>Exam not found</p>
      </div>
    )
  }

  if (submitted) {
    return (
      <ExamSuccessModal
        exam={exam}
        results={{ total: exam.questions.length, score: Object.keys(answers).length }}
        onDashboard={() => {
          if (recorderRef.current && recorderRef.current.getStatus().isRecording) {
            recorderRef.current.stopRecording()
          }
          navigate("/student")
        }}
        onViewResults={() => {
          if (recorderRef.current && recorderRef.current.getStatus().isRecording) {
            recorderRef.current.stopRecording()
          }
          navigate(`/results/${exam.id}`)
        }}
      />
    )
  }

  const currentQuestion = exam.questions[currentQuestionIndex]
  const totalQuestions = exam.questions.length

  return (
    <div className="exam-page">
      <div className="exam-header">
        <div className="exam-info">
          <h1>{exam.title}</h1>
          <div className="exam-meta">
            <span className="question-counter">
              Question {currentQuestionIndex + 1} of {totalQuestions}
            </span>
          </div>
        </div>
        <div className="exam-timer">
          <span className={`timer ${timeLeft < 300 ? "warning" : ""}`}>{formatTime(timeLeft)}</span>
        </div>
      </div>

      <div className="exam-content">
        <div className="question-navigation">
          <h3>Questions</h3>
          <div className="question-grid">
            {exam.questions.map((q, idx) => (
              <button
                key={q.id}
                onClick={() => setCurrentQuestionIndex(idx)}
                className={`question-btn ${idx === currentQuestionIndex ? "active" : ""} ${answers[q.id] ? "answered" : ""} ${flaggedQuestions.has(q.id) ? "flagged" : ""}`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
          <div className="legend">
            <div className="legend-item">
              <span className="dot answered"></span> Answered
            </div>
            <div className="legend-item">
              <span className="dot flagged"></span> Flagged
            </div>
            <div className="legend-item">
              <span className="dot active"></span> Current
            </div>
          </div>
        </div>

        <div className="question-area">
          <div className="question-header">
            <span className="question-type">{currentQuestion.question_type.toUpperCase()}</span>
            <span className="question-points">{currentQuestion.points} points</span>
            <button
              className={`flag-btn ${flaggedQuestions.has(currentQuestion.id) ? "flagged" : ""}`}
              onClick={() => handleFlagQuestion(currentQuestion.id)}
            >
              {flaggedQuestions.has(currentQuestion.id) ? "Unflag" : "Flag"}
            </button>
          </div>

          <div className="question-content">
            {currentQuestion.question_type === "mcq" && (
              <MCQQuestion
                question={currentQuestion}
                answer={answers[currentQuestion.id]}
                onAnswerChange={(value) => handleAnswerChange(currentQuestion.id, value)}
              />
            )}
            {currentQuestion.question_type === "coding" && (
              <CodingQuestion
                question={currentQuestion}
                answer={answers[currentQuestion.id]}
                onAnswerChange={(value) => handleAnswerChange(currentQuestion.id, value)}
              />
            )}
            {currentQuestion.question_type === "descriptive" && (
              <DescriptiveQuestion
                question={currentQuestion}
                answer={answers[currentQuestion.id]}
                onAnswerChange={(value) => handleAnswerChange(currentQuestion.id, value)}
              />
            )}
          </div>

          <div className="question-actions">
            <button
              className="nav-btn prev"
              onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentQuestionIndex === 0}
            >
              Previous
            </button>
            {currentQuestionIndex < totalQuestions - 1 ? (
              <button
                className="nav-btn next"
                onClick={() => setCurrentQuestionIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
              >
                Next
              </button>
            ) : (
              <button className="submit-btn" onClick={handleSubmitExam}>
                Submit Exam
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ExamPage
