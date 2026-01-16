"use client"

import { useEffect, useState } from "react"
import "./ExamTimer.css"

function ExamTimer({ startTime, durationMinutes, onTimeUp }) {
  const [timeRemaining, setTimeRemaining] = useState(durationMinutes * 60)
  const [isWarning, setIsWarning] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          onTimeUp()
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [onTimeUp])

  useEffect(() => {
    setIsWarning(timeRemaining < 60)
  }, [timeRemaining])

  const minutes = Math.floor(timeRemaining / 60)
  const seconds = timeRemaining % 60

  return (
    <div className={`exam-timer ${isWarning ? "warning" : ""}`}>
      <span>Time Remaining:</span>
      <span className="time">
        {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
      </span>
    </div>
  )
}

export default ExamTimer
