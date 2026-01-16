"use client"

import { useState, useEffect, useRef } from "react"
import axios from "axios"
import "./RecordingPlayback.css"

const RecordingPlayback = ({ examAttemptId, recordingType = "live", onClose }) => {
  const [recordingUrl, setRecordingUrl] = useState(null)
  const videoRef = useRef(null)

  useEffect(() => {
    const fetchRecording = async () => {
      try {
        const endpoint =
          recordingType === "live"
            ? `${process.env.REACT_APP_API_URL}/api/recording/live-monitoring/${examAttemptId}`
            : `${process.env.REACT_APP_API_URL}/api/recording/${examAttemptId}`

        const response = await axios.get(endpoint, { responseType: "blob" })

        const url = URL.createObjectURL(response.data)
        setRecordingUrl(url)
      } catch (error) {
        console.error("Error fetching recording:", error)
      }
    }

    fetchRecording()
  }, [examAttemptId, recordingType])

  return (
    <div className="recording-playback">
      {recordingUrl ? (
        <video ref={videoRef} controls autoPlay className="video-element">
          <source src={recordingUrl} type="video/mp4" />
          Your browser does not support the video tag.
        </video>
      ) : (
        <p>Loading recording...</p>
      )}
    </div>
  )
}

export default RecordingPlayback
