"use client"

import { useState, useEffect } from "react"
import axios from "axios"
import RecordingPlayback from "./RecordingPlayback"
import "./RecordingsList.css"

const RecordingsList = ({ examId }) => {
  const [recordings, setRecordings] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedRecording, setSelectedRecording] = useState(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [sortBy, setSortBy] = useState("date-desc")

  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"
  const token = localStorage.getItem("token")

  useEffect(() => {
    fetchRecordings()
  }, [examId])

  const fetchRecordings = async () => {
    try {
      setLoading(true)
      const response = await axios.get(`${API_URL}/api/admin/recordings${examId ? `?examId=${examId}` : ""}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      setRecordings(response.data)
    } catch (error) {
      console.error("[v0] Error fetching recordings:", error)
    } finally {
      setLoading(false)
    }
  }

  const filteredRecordings = recordings
    .filter(
      (rec) =>
        rec.studentName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rec.examTitle?.toLowerCase().includes(searchTerm.toLowerCase()),
    )
    .sort((a, b) => {
      switch (sortBy) {
        case "date-desc":
          return new Date(b.createdAt) - new Date(a.createdAt)
        case "date-asc":
          return new Date(a.createdAt) - new Date(b.createdAt)
        case "duration-desc":
          return (b.duration || 0) - (a.duration || 0)
        case "student":
          return a.studentName.localeCompare(b.studentName)
        default:
          return 0
      }
    })

  const formatDate = (date) => {
    return new Date(date).toLocaleString()
  }

  const formatDuration = (seconds) => {
    if (!seconds) return "N/A"
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}m ${secs}s`
  }

  if (loading) {
    return (
      <div className="recordings-container">
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading recordings...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="recordings-container">
      <div className="recordings-header">
        <h2>Exam Recordings</h2>
        <p className="recordings-count">
          {filteredRecordings.length} recording{filteredRecordings.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="recordings-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="Search by student name or exam title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="sort-box">
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="sort-select">
            <option value="date-desc">Latest First</option>
            <option value="date-asc">Oldest First</option>
            <option value="duration-desc">Longest Duration</option>
            <option value="student">Student Name</option>
          </select>
        </div>

        <button onClick={fetchRecordings} className="refresh-btn">
          Refresh
        </button>
      </div>

      {filteredRecordings.length === 0 ? (
        <div className="empty-state">
          <p>No recordings found</p>
          {searchTerm && <p className="help-text">Try adjusting your search criteria</p>}
        </div>
      ) : (
        <div className="recordings-table">
          <table>
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Exam Title</th>
                <th>Date</th>
                <th>Duration</th>
                <th>Size</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecordings.map((recording) => (
                <tr key={recording.id}>
                  <td className="student-cell">{recording.studentName}</td>
                  <td className="exam-cell">{recording.examTitle}</td>
                  <td className="date-cell">{formatDate(recording.createdAt)}</td>
                  <td className="duration-cell">{formatDuration(recording.duration)}</td>
                  <td className="size-cell">
                    {recording.fileSize ? `${(recording.fileSize / (1024 * 1024)).toFixed(2)} MB` : "N/A"}
                  </td>
                  <td className="action-cell">
                    <button className="play-recording-btn" onClick={() => setSelectedRecording(recording)}>
                      Play
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedRecording && (
        <RecordingPlayback
          attemptId={selectedRecording.attemptId}
          studentName={selectedRecording.studentName}
          examTitle={selectedRecording.examTitle}
          onClose={() => setSelectedRecording(null)}
        />
      )}
    </div>
  )
}

export default RecordingsList
