/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect, useRef } from "react"
import axios from "axios"
import "./RecordingPlayback.css"

function RecordingPlayback({ attemptId, onClose }) {
  const [videoUrl, setVideoUrl] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const videoRef = useRef(null)
  
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  
  useEffect(() => {
    const fetchRecording = async () => {
      try {
        const token = localStorage.getItem("token")
        
        if (!token) {
          throw new Error("No authentication token found")
        }
        
        console.log("[v0] Fetching recording from:", `${API_URL}/api/recordings/${attemptId}`)
        
        // Fetch as blob instead of JSON
        const response = await axios.get(
          `${API_URL}/api/recordings/${attemptId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            },
            responseType: 'blob' // Important: get binary data as blob
          }
        )
        
        console.log("[v0] Recording fetched successfully, size:", response.data.size)
        
        // Create object URL from blob
        const url = URL.createObjectURL(response.data)
        setVideoUrl(url)
        setLoading(false)
      } catch (err) {
        console.error("[v0] Error fetching recording:", err)
        
        if (err.response?.status === 404) {
          setError("Recording not found. The exam may not have been recorded or the recording was not saved.")
        } else if (err.response?.status === 401) {
          setError("Unauthorized. Please log in again.")
        } else {
          setError(err.response?.data?.error || err.message || "Failed to load recording")
        }
        
        setLoading(false)
      }
    }
    
    if (attemptId) {
      fetchRecording()
    } else {
      setError("No attempt ID provided")
      setLoading(false)
    }
    
    // Cleanup: revoke object URL when component unmounts
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl)
      }
    }
  }, [attemptId, API_URL])
  
  const handlePlayPause = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
      }
      setIsPlaying(!isPlaying)
    }
  }
  
  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime)
    }
  }
  
  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration)
    }
  }
  
  const handleSeek = (e) => {
    const time = parseFloat(e.target.value)
    if (videoRef.current) {
      videoRef.current.currentTime = time
      setCurrentTime(time)
    }
  }
  
  const handleDownload = () => {
    if (videoUrl) {
      const a = document.createElement('a')
      a.href = videoUrl
      a.download = `exam-recording-${attemptId}.webm`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    }
  }
  
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  
  if (loading) {
    return (
      <div className="recording-container">
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading recording...</p>
        </div>
      </div>
    )
  }
  
  if (error) {
    return (
      <div className="recording-container">
        <div className="error-state">
          <div className="error-icon">⚠️</div>
          <h3>Recording Not Available</h3>
          <p className="error-message">{error}</p>
          <div className="error-details">
            <p>Possible reasons:</p>
            <ul>
              <li>The student's recording was not captured</li>
              <li>Recording permissions were not granted</li>
              <li>The recording file is missing from the server</li>
              <li>Network or server error occurred</li>
            </ul>
          </div>
          {onClose && (
            <button className="close-btn" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </div>
    )
  }
  
  if (!videoUrl) {
    return (
      <div className="recording-container">
        <div className="no-recording">
          <div className="info-icon">ℹ️</div>
          <h3>No Recording Available</h3>
          <p>This exam attempt does not have a recording.</p>
          {onClose && (
            <button className="close-btn" onClick={onClose}>
              Close
            </button>
          )}
        </div>
      </div>
    )
  }
  
  return (
    <div className="recording-playback">
      <div className="recording-player">
        <video
          ref={videoRef}
          className="video-element"
          src={videoUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          controls={false}
        />
        
        <div className="player-controls">
          <div className="progress-container">
            <input
              type="range"
              className="progress-slider"
              min="0"
              max={duration || 0}
              value={currentTime}
              onChange={handleSeek}
            />
            <div className="time-display">
              {formatTime(currentTime)} / {formatTime(duration)}
            </div>
          </div>
          
          <div className="control-buttons">
            <button
              className={isPlaying ? "pause-btn control-btn" : "play-btn control-btn"}
              onClick={handlePlayPause}
            >
              {isPlaying ? "⏸ Pause" : "▶ Play"}
            </button>
            <button
              className="download-btn control-btn"
              onClick={handleDownload}
            >
              ⬇ Download
            </button>
          </div>
        </div>
      </div>
      
      <div className="recording-metadata">
        <div className="metadata-item">
          <span className="label">Attempt ID</span>
          <span className="value">{attemptId}</span>
        </div>
        <div className="metadata-item">
          <span className="label">Duration</span>
          <span className="value">{formatTime(duration)}</span>
        </div>
        <div className="metadata-item">
          <span className="label">Status</span>
          <span className="value">Ready for Review</span>
        </div>
      </div>
    </div>
  )
}

export default RecordingPlayback