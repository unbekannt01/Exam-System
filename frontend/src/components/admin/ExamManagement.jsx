"use client"

import { useState, useEffect } from "react"
import axios from "axios"
import "./AdminComponents.css"

function ExamManagement() {
  const [exams, setExams] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editingExam, setEditingExam] = useState(null)
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    duration_minutes: 60,
    passing_score: 40,
    enable_screen_recording: true,
  })

  useEffect(() => {
    fetchExams()
  }, [])

  const fetchExams = async () => {
    try {
      const token = localStorage.getItem("token")
      const user = JSON.parse(localStorage.getItem("user"))
      const response = await axios.get(
        `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/api/admin/exams/${user.id}`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
      setExams(response.data)
    } catch (err) {
      console.log("Failed to fetch exams:", err)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const token = localStorage.getItem("token")
      let response
      if (editingExam) {
        response = await axios.put(
          `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/api/exams/${editingExam.id}`,
          formData,
          { headers: { Authorization: `Bearer ${token}` } },
        )
        setExams(exams.map(exam => exam.id === editingExam.id ? response.data.exam : exam))
      } else {
        response = await axios.post(
          `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/api/exams`,
          formData,
          { headers: { Authorization: `Bearer ${token}` } },
        )
        setExams([...exams, response.data.exam])
      }
      setFormData({
        title: "",
        description: "",
        duration_minutes: 60,
        passing_score: 40,
        enable_screen_recording: true,
      })
      setShowForm(false)
      setEditingExam(null)
    } catch (err) {
      console.log("Failed to save exam:", err)
    }
  }

  const publishExam = async (examId) => {
    try {
      const token = localStorage.getItem("token")
      await axios.put(
        `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/api/exams/${examId}/publish`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      )
      fetchExams()
    } catch (err) {
      console.log("Failed to publish exam:", err)
    }
  }

  const editExam = (exam) => {
    setEditingExam(exam)
    setFormData({
      title: exam.title,
      description: exam.description,
      duration_minutes: exam.duration_minutes,
      passing_score: exam.passing_score,
      enable_screen_recording: exam.enable_screen_recording,
    })
    setShowForm(true)
  }

  const deleteExam = async (examId) => {
    if (window.confirm("Are you sure you want to delete this exam?")) {
      try {
        const token = localStorage.getItem("token")
        await axios.delete(
          `${process.env.REACT_APP_API_URL || "http://localhost:3001"}/api/exams/${examId}`,
          { headers: { Authorization: `Bearer ${token}` } },
        )
        setExams(exams.filter(exam => exam.id !== examId))
      } catch (err) {
        console.log("Failed to delete exam:", err)
      }
    }
  }

  return (
    <div className="exam-management">
      <div className="section-header">
        <h2>Exam Management</h2>
        <button onClick={() => { setShowForm(!showForm); setEditingExam(null); setFormData({ title: "", description: "", duration_minutes: 60, passing_score: 40, enable_screen_recording: true }); }} className="create-btn">
          {showForm ? "Cancel" : "Create Exam"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="exam-form">
          <div className="form-group">
            <label>Exam Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
          </div>
          <div className="form-group">
            <label>Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Duration (minutes)</label>
              <input
                type="number"
                value={formData.duration_minutes}
                onChange={(e) => setFormData({ ...formData, duration_minutes: Number(e.target.value) })}
              />
            </div>
            <div className="form-group">
              <label>Passing Score (%)</label>
              <input
                type="number"
                value={formData.passing_score}
                onChange={(e) => setFormData({ ...formData, passing_score: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="form-group">
            <label>
              <input
                type="checkbox"
                checked={formData.enable_screen_recording}
                onChange={(e) => setFormData({ ...formData, enable_screen_recording: e.target.checked })}
              />
              Enable Screen Recording
            </label>
          </div>
          <button type="submit" className="submit-btn">
            {editingExam ? "Update Exam" : "Create Exam"}
          </button>
        </form>
      )}

      <div className="exams-list">
        {exams.map((exam) => (
          <div key={exam.id} className="exam-card">
            <div className="exam-card-header">
              <h3>{exam.title}</h3>
              <span className="status-badge">{exam.status}</span>
            </div>
            <p className="exam-description">{exam.description}</p>
            <div className="exam-meta">
              <span>Duration: {exam.duration_minutes} min</span>
              <span>Questions: {exam.questions?.length || 0}</span>
              <span>Recording: {exam.enable_screen_recording ? "Yes" : "No"}</span>
            </div>
            <div className="exam-actions">
              <button onClick={() => editExam(exam)} className="action-btn" disabled={exam.status !== "draft"}>Edit</button>
              <button onClick={() => deleteExam(exam.id)} className="action-btn delete-btn" disabled={exam.status !== "draft"}>Delete</button>
              <button className="action-btn">Add Questions</button>
              {exam.status === "draft" && (
                <button onClick={() => publishExam(exam.id)} className="action-btn publish-btn">
                  Publish
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default ExamManagement
