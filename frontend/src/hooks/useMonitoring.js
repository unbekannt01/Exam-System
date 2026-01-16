"use client"

import { useEffect, useRef } from "react"
import { io } from "socket.io-client"

export const useMonitoring = (examId, studentId, onViolation) => {
  const socketRef = useRef(null)

  useEffect(() => {
    const SOCKET_URL = process.env.REACT_APP_WEBSOCKET_URL || "ws://localhost:3001"
    socketRef.current = io(SOCKET_URL)

    socketRef.current.on("connect", () => {
      socketRef.current.emit("join-exam-monitoring", examId)
    })

    socketRef.current.on("violation-detected", (data) => {
      onViolation?.(data)
    })

    socketRef.current.on("disconnect", () => {
    })

    return () => {
      socketRef.current?.disconnect()
    }
  }, [examId, onViolation])

  const sendScreenCapture = (screenshot) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("send-screen-capture", {
        examId,
        studentId,
        screenshot,
      })
    }
  }

  const reportViolation = (violationType) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("report-violation", {
        examId,
        studentId,
        violationType,
      })
    }
  }

  return { sendScreenCapture, reportViolation }
}
