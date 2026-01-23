/* eslint-disable no-unused-vars */
/* eslint-disable no-undef */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable no-restricted-globals */
"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import "./Dashboard.css";
import BulkImportModal from "../components/BulkImportModal"; // Import BulkImportModal component
import RecordingPlayback from "../components/RecordingPlayback";

function AdminDashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState("exams");
  const [exams, setExams] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedExamForQuestions, setSelectedExamForQuestions] =
    useState(null);
  const [questionData, setQuestionData] = useState({
    question_text: "",
    question_type: "mcq",
    points: 1,
    mcq_options: ["", "", "", ""],
    correct_answer: "",
  });
  const [examQuestions, setExamQuestions] = useState([]);
  const [ongoingExams, setOngoingExams] = useState([]);
  const [selectedStudentMonitoring, setSelectedStudentMonitoring] =
    useState(null);
  const [studentScreenCaptures, setStudentScreenCaptures] = useState([]);
  const [studentViolations, setStudentViolations] = useState([]);
  const [reattemptRequests, setReattemptRequests] = useState([]);
  const [selectedExamForAnalytics, setSelectedExamForAnalytics] =
    useState(null);
  const [selectedStudentForAnalytics, setSelectedStudentForAnalytics] =
    useState(null);
  const [studentAnalytics, setStudentAnalytics] = useState(null);
  const [liveCameraStreams, setLiveCameraStreams] = useState([]);
  const [fullscreenView, setFullscreenView] = useState(null); // 'screen' or 'camera'
  const [allExamAttempts, setAllExamAttempts] = useState([]);
  const [selectedAttemptForHistory, setSelectedAttemptForHistory] =
    useState(null);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    duration_minutes: 60,
    passing_score: 40,
  });
  const [selectedStudents, setSelectedStudents] = useState([]);
  const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001";
  const token = localStorage.getItem("token");

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [showEditQuestionModal, setShowEditQuestionModal] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [questionFormData, setQuestionFormData] = useState({
    question_text: "",
    question_type: "mcq",
    points: 1,
    mcq_options: ["", "", "", ""],
    correct_answer: "1",
  });
  const [examAssignments, setExamAssignments] = useState([]);
  const [showAssignmentsModal, setShowAssignmentsModal] = useState(false);

  // useEffect(() => {
  //   const savedToken = localStorage.getItem("authToken");
  //   if (savedToken) {
  //     setToken(savedToken);
  //     fetchUserDetails(savedToken); // Fetch user details to restore session
  //   } else {
  //     onLogout(); // Use the existing onLogout prop
  //   }
  // }, []);

  // const fetchUserDetails = async (token) => {
  //   try {
  //     const response = await axios.get(`${API_URL}/api/auth/me`, {
  //       headers: { Authorization: `Bearer ${token}` },
  //     });
  //     setUser(response.data);
  //   } catch (error) {
  //     console.error("Error fetching user details:", error);
  //     onLogout(); // Use the existing onLogout prop
  //   }
  // };

  useEffect(() => {
    fetchExams();
    fetchStudents();
  }, []);

  // Poll for camera streams when monitoring
  useEffect(() => {
    if (selectedStudentMonitoring?.attempt_id) {
      fetchStudentMonitoring(selectedStudentMonitoring.attempt_id);
      const interval = setInterval(() => {
        fetchStudentMonitoring(selectedStudentMonitoring.attempt_id);
      }, 3000);
      return () => clearInterval(interval);
    } else {
      setLiveCameraStreams([]);
    }
  }, [selectedStudentMonitoring?.attempt_id]);

  const fetchExamAssignments = async () => {
    try {
      const response = await axios.get(
        `${API_URL}/api/admin/exam-assignments`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setExamAssignments(response.data);
    } catch (error) {}
  };

  const handleToggleAssignment = async (assignmentId, currentStatus) => {
    try {
      await axios.put(
        `${API_URL}/api/admin/exam-assignment/${assignmentId}/toggle`,
        { is_active: !currentStatus },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      fetchExamAssignments();
      alert(
        `Assignment ${!currentStatus ? "activated" : "deactivated"} successfully!`,
      );
    } catch (error) {
      alert("Error updating assignment");
    }
  };

  const handleDeleteAssignment = async (assignmentId) => {
    if (!confirm("Are you sure you want to delete this assignment?")) return;

    try {
      await axios.delete(
        `${API_URL}/api/admin/exam-assignment/${assignmentId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      fetchExamAssignments();
      alert("Assignment deleted successfully!");
    } catch (error) {
      alert("Error deleting assignment");
    }
  };

  const handleDeleteStudent = async (studentId) => {
    if (
      window.confirm(
        "Are you sure you want to delete this student and all their data? This action cannot be undone.",
      )
    ) {
      try {
        await axios.delete(`${API_URL}/api/admin/student/${studentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        alert("Student deleted successfully");
        fetchStudents();
      } catch (error) {
        alert(
          "Error deleting student: " +
            (error.response?.data?.error || error.message),
        );
      }
    }
  };

  const handleDeleteExamAttempt = async (attemptId) => {
    if (
      window.confirm(
        "Are you sure you want to delete this exam attempt? This will remove all associated data.",
      )
    ) {
      try {
        await axios.delete(`${API_URL}/api/admin/exam-attempt/${attemptId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        alert("Exam attempt deleted successfully");
        fetchAllExamAttempts();
      } catch (error) {
        alert(
          "Error deleting exam attempt: " +
            (error.response?.data?.error || error.message),
        );
      }
    }
  };

  const handleRequestReattempt = async () => {
    const selectedAssignment = examAssignments.find(
      (a) => a.id === selectedStudentForAnalytics,
    );
    if (!selectedAssignment) {
      alert("Please select a student assignment first");
      return;
    }

    try {
      const reason = prompt("Why do you need to reattempt this exam?");
      if (reason === null) return;

      await axios.post(
        `${API_URL}/api/student/reattempt-request`,
        {
          assignment_id: selectedAssignment.id,
          reason: reason,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      alert("Reattempt request submitted successfully");
      fetchReattemptRequests();
    } catch (error) {
      alert(
        "Error submitting reattempt request: " +
          (error.response?.data?.error || error.message),
      );
    }
  };

  const fetchExamQuestions = async (examId) => {
    try {
      const response = await axios.get(
        `${API_URL}/api/exams/${examId}/questions`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setExamQuestions(response.data);
    } catch (error) {}
  };

  const fetchOngoingExams = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/admin/ongoing-exams`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setOngoingExams(response.data);
    } catch (error) {}
  };

  const fetchStudentMonitoring = async (attemptId) => {
    try {
      const [recordingsRes, violationsRes] = await Promise.all([
        api.get(`/api/recordings/attempt/${attemptId}`),
        api.get(`/api/admin/exam-attempt/${attemptId}/violations`),
      ]);
      setStudentScreenCaptures([]); // Clear screen captures as they are no longer used
      setStudentViolations(violationsRes.data);
      setLiveCameraStreams(recordingsRes.data || []); // Use recordings for video playback
    } catch (error) {}
  };

  const fetchReattemptRequests = async () => {
    try {
      const response = await axios.get(
        `${API_URL}/api/admin/reattempt-requests`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setReattemptRequests(response.data);
    } catch (error) {}
  };

  const handleReattemptResponse = async (
    requestId,
    action,
    adminResponse = "",
  ) => {
    try {
      await axios.post(
        `${API_URL}/api/admin/reattempt-requests/${requestId}/respond`,
        { action, admin_response: adminResponse },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      alert(`Request ${action}d successfully!`);
      fetchReattemptRequests();
    } catch (error) {
      alert(error.response?.data?.error || "Error processing request");
    }
  };

  const fetchStudentAnalytics = async (examId, studentId) => {
    try {
      const response = await axios.get(
        `${API_URL}/api/admin/exam/${examId}/student/${studentId}/analytics`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setStudentAnalytics(response.data);
    } catch (error) {
      alert("Error fetching analytics");
    }
  };

  const fetchAllExamAttempts = async () => {
    try {
      // Fetch all completed exam attempts
      const response = await axios.get(
        `${API_URL}/api/admin/exam-attempts/all`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setAllExamAttempts(response.data);
    } catch (error) {
      // If endpoint doesn't exist, fetch from individual exams
      const allAttempts = [];
      for (const exam of exams) {
        try {
          const res = await axios.get(
            `${API_URL}/api/admin/exam/${exam.id}/results`,
            {
              headers: { Authorization: `Bearer ${token}` },
            },
          );
          allAttempts.push(
            ...res.data.map((attempt) => ({
              ...attempt,
              exam_title: exam.title,
            })),
          );
        } catch (err) {}
      }
      setAllExamAttempts(allAttempts);
    }
  };

  const fetchAttemptHistory = async (attemptId) => {
    try {
      const [capturesRes, violationsRes, streamsRes] = await Promise.all([
        axios.get(`${API_URL}/api/admin/exam-attempt/${attemptId}/captures`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${API_URL}/api/admin/exam-attempt/${attemptId}/violations`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios
          .get(`${API_URL}/api/admin/exam/attempt/${attemptId}/stream`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          .catch(() => ({ data: [] })),
      ]);
      setSelectedAttemptForHistory({
        id: attemptId,
        captures: capturesRes.data,
        violations: violationsRes.data,
        streams: streamsRes.data || [],
      });
    } catch (error) {}
  };

  const fetchExams = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/exams`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setExams(response.data);
    } catch (error) {}
  };

  const fetchStudents = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/admin/students`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setStudents(response.data);
    } catch (error) {}
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!selectedExamForQuestions) {
      alert("Please select an exam first");
      return;
    }

    try {
      await axios.post(
        `${API_URL}/api/exams/${selectedExamForQuestions}/questions`,
        questionData,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      setQuestionData({
        question_text: "",
        question_type: "mcq",
        points: 1,
        mcq_options: ["", "", "", ""],
        correct_answer: "",
      });
      fetchExamQuestions(selectedExamForQuestions);
      alert("Question added successfully!");
    } catch (error) {
      alert("Error adding question");
    }
  };

  const handleUpdateExam = async () => {
    if (!editingExam) return;

    try {
      await axios.put(`${API_URL}/api/exams/${editingExam.id}`, formData, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setShowEditModal(false);
      setEditingExam(null);
      await fetchExams();
      alert("Exam updated successfully!");
    } catch (error) {
      alert(
        "Error updating exam: " +
          (error.response?.data?.error || error.message),
      );
    }
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/api/exams`, formData, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setFormData({
        title: "",
        description: "",
        duration_minutes: 60,
        passing_score: 40,
      });
      fetchExams();
      alert("Exam created successfully!");
    } catch (error) {
      alert("Error creating exam");
    }
  };

  const handlePublishExam = async (examId) => {
    try {
      await axios.put(
        `${API_URL}/api/exams/${examId}/publish`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      fetchExams();
      alert("Exam published!");
    } catch (error) {
      alert("Error publishing exam");
    }
  };

  const handleEditExam = (exam) => {
    setEditingExam(exam);
    setFormData({
      title: exam.title,
      description: exam.description,
      duration_minutes: exam.duration_minutes,
      passing_score: exam.passing_score,
    });
    setShowEditModal(true);
  };

  const handleUpdateQuestion = async () => {
    if (!editingQuestion) return;

    try {
      // Update question with options in one call
      await axios.put(
        `${API_URL}/api/questions/${editingQuestion.id}`,
        {
          question_text: questionFormData.question_text,
          question_type: questionFormData.question_type,
          points: questionFormData.points,
          mcq_options:
            questionFormData.question_type === "mcq"
              ? questionFormData.mcq_options
              : undefined,
          correct_answer:
            questionFormData.question_type === "mcq"
              ? questionFormData.correct_answer
              : undefined,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      if (selectedExamForQuestions)
        fetchExamQuestions(selectedExamForQuestions);
      setShowEditQuestionModal(false);
      setEditingQuestion(null);
      alert("Question updated!");
    } catch (error) {
      alert(
        "Error updating question: " +
          (error.response?.data?.error || error.message),
      );
    }
  };

  const handleDeleteExam = async (examId) => {
    if (confirm("Are you sure you want to delete this exam?")) {
      try {
        await axios.delete(`${API_URL}/api/exams/${examId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        fetchExams();
        alert("Exam deleted!");
      } catch (error) {
        alert("Error deleting exam");
      }
    }
  };

  const handleEditQuestion = async (question) => {
    try {
      // Fetch full question details with options if MCQ
      let fullQuestion = question;
      if (
        question.question_type === "mcq" &&
        (!question.options || question.options.length === 0)
      ) {
        const response = await axios.get(
          `${API_URL}/api/questions/${question.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        fullQuestion = response.data;
      }

      setEditingQuestion(fullQuestion);

      // Prepare form data with proper options
      const mcqOptions =
        fullQuestion.options && fullQuestion.options.length > 0
          ? fullQuestion.options.map((opt) => opt.option_text)
          : ["", "", "", ""];

      // Pad options array to 4 if less than 4
      while (mcqOptions.length < 4) {
        mcqOptions.push("");
      }

      const correctAnswerIndex =
        fullQuestion.options && fullQuestion.options.length > 0
          ? fullQuestion.options.findIndex((opt) => opt.is_correct)
          : -1;

      setQuestionFormData({
        question_text: fullQuestion.question_text || "",
        question_type: fullQuestion.question_type || "mcq",
        points: fullQuestion.points || 1,
        mcq_options: mcqOptions,
        correct_answer:
          correctAnswerIndex >= 0 ? (correctAnswerIndex + 1).toString() : "1",
      });
      setShowEditQuestionModal(true);
    } catch (error) {
      alert("Error loading question details");
    }
  };

  const handleDeleteQuestion = async (questionId) => {
    if (confirm("Are you sure you want to delete this question?")) {
      try {
        await axios.delete(`${API_URL}/api/questions/${questionId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (selectedExamForQuestions)
          fetchExamQuestions(selectedExamForQuestions);
        alert("Question deleted!");
      } catch (error) {
        alert("Error deleting question");
      }
    }
  };

  const handleAssignExam = async () => {
    if (!selectedExamForQuestions || selectedStudents.length === 0) {
      alert("Please select an exam and at least one student");
      return;
    }

    try {
      const results = [];
      const errors = [];

      for (const studentEmail of selectedStudents) {
        try {
          const response = await axios.post(
            `${API_URL}/api/admin/exam/assign`,
            { exam_id: selectedExamForQuestions, student_email: studentEmail },
            { headers: { Authorization: `Bearer ${token}` } },
          );
          results.push({ email: studentEmail, link: response.data.examLink });
        } catch (error) {
          errors.push({
            email: studentEmail,
            error: error.response?.data?.error || error.message,
          });
        }
      }

      if (results.length > 0) {
        const links = results.map((r) => `${r.email}: ${r.link}`).join("\n\n");
        alert(
          `Exam assigned successfully to ${results.length} student(s)!\n\n${links}`,
        );
        fetchExamAssignments(); // Refresh assignments list
      }

      if (errors.length > 0) {
        const errorMsg = errors.map((e) => `${e.email}: ${e.error}`).join("\n");
        alert(`Failed for ${errors.length} student(s):\n${errorMsg}`);
      }

      setSelectedStudents([]);
    } catch (error) {
      alert("Error assigning exam");
    }
  };

  const toggleStudentSelection = (email) => {
    setSelectedStudents((prev) => {
      if (prev.includes(email)) {
        return prev.filter((e) => e !== email);
      } else {
        return [...prev, email];
      }
    });
  };

  const renderMonitoringTab = () => {
    return (
      <div>
        {selectedStudentMonitoring ? (
          <RecordingPlayback
            examAttemptId={selectedStudentMonitoring.attempt_id}
            recordingType="recorded" // Use "live" for live monitoring
            onClose={() => setSelectedStudentMonitoring(null)}
          />
        ) : (
          <div>
            <h3>Ongoing Exams</h3>
            {ongoingExams.length > 0 ? (
              <ul className="student-list">
                {ongoingExams.map((exam) => (
                  <li key={exam.attempt_id} className="student-item">
                    <span>
                      {exam.student_name} ({exam.student_email})
                    </span>
                    <button onClick={() => setSelectedStudentMonitoring(exam)}>
                      View Recording
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No students are currently taking exams.</p>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="dashboard-container">
      <div className="header">
        <h1>Admin Dashboard</h1>
        <div className="header-right">
          <span>Welcome, {user.name}</span>
          <button onClick={onLogout} className="logout-btn">
            Logout
          </button>
        </div>
      </div>

      <div className="container">
        <div className="tabs">
          <button
            className={`tab-btn ${activeTab === "exams" ? "active" : ""}`}
            onClick={() => setActiveTab("exams")}
          >
            Manage Exams
          </button>
          <button
            className={`tab-btn ${activeTab === "questions" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("questions");
              if (selectedExamForQuestions)
                fetchExamQuestions(selectedExamForQuestions);
            }}
          >
            Add Questions
          </button>
          <button
            className={`tab-btn ${activeTab === "students" ? "active" : ""}`}
            onClick={() => setActiveTab("students")}
          >
            Manage Students
          </button>
          <button
            className={`tab-btn ${activeTab === "assign" ? "active" : ""}`}
            onClick={() => setActiveTab("assign")}
          >
            Assign Exams
          </button>
          <button
            className={`tab-btn ${activeTab === "assignments" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("assignments");
              fetchExamAssignments();
            }}
          >
            Manage Assignments
          </button>
          <button
            className={`tab-btn ${activeTab === "monitoring" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("monitoring");
              fetchOngoingExams();
            }}
          >
            Live Monitoring
          </button>
          <button
            className={`tab-btn ${activeTab === "reattempts" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("reattempts");
              fetchReattemptRequests();
            }}
          >
            Re-attempt Requests
          </button>
          <button
            className={`tab-btn ${activeTab === "analytics" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("analytics");
            }}
          >
            Analytics
          </button>
          <button
            className={`tab-btn ${activeTab === "examHistory" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("examHistory");
              fetchAllExamAttempts();
            }}
          >
            Exam History
          </button>
        </div>

        {activeTab === "exams" && (
          <>
            <div className="form-container">
              <h3>Create New Exam</h3>
              <form onSubmit={handleCreateExam}>
                <div className="form-row">
                  <div className="form-group">
                    <label>Exam Title</label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) =>
                        setFormData({ ...formData, title: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Duration (minutes)</label>
                    <input
                      type="number"
                      value={formData.duration_minutes}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          duration_minutes: Number.parseInt(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Passing Score (%)</label>
                    <input
                      type="number"
                      value={formData.passing_score}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          passing_score: Number.parseInt(e.target.value),
                        })
                      }
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  Create Exam
                </button>
              </form>
            </div>

            <div className="table-container">
              <h3 style={{ marginBottom: "20px", color: "var(--primary)" }}>
                All Exams
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Duration</th>
                    <th>Passing Score</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.map((exam) => (
                    <tr key={exam.id}>
                      <td>{exam.title}</td>
                      <td>{exam.duration_minutes} min</td>
                      <td>{exam.passing_score}%</td>
                      <td>
                        {exam.status === "published" ? "Published" : "Draft"}
                      </td>
                      <td className="action-buttons">
                        <button
                          onClick={() => handleEditExam(exam)}
                          className="btn btn-primary"
                        >
                          Edit
                        </button>
                        {exam.status !== "published" && (
                          <>
                            <button
                              onClick={() => handleDeleteExam(exam.id)}
                              className="btn btn-danger"
                            >
                              Delete
                            </button>
                            <button
                              onClick={() => handlePublishExam(exam.id)}
                              className="btn btn-secondary"
                            >
                              Publish
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {activeTab === "questions" && (
          <>
            <div className="form-container">
              <div className="form-header">
                <h3>Add Questions to Exam</h3>
                {selectedExamForQuestions && (
                  <button
                    className="btn btn-secondary"
                    onClick={() => setShowBulkImportModal(true)}
                    style={{ marginLeft: "auto" }}
                  >
                    📥 Bulk Import
                  </button>
                )}
              </div>
              <div className="form-group">
                <label>Select Exam</label>
                <select
                  value={selectedExamForQuestions || ""}
                  onChange={(e) => {
                    const examId = e.target.value;
                    setSelectedExamForQuestions(examId);
                    if (examId) fetchExamQuestions(examId);
                  }}
                >
                  <option value="">Choose an exam...</option>
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.title}
                    </option>
                  ))}
                </select>
              </div>

              {selectedExamForQuestions && (
                <form
                  onSubmit={handleAddQuestion}
                  style={{ marginTop: "20px" }}
                >
                  <div className="form-group">
                    <label>Question Type</label>
                    <select
                      value={questionData.question_type}
                      onChange={(e) =>
                        setQuestionData({
                          ...questionData,
                          question_type: e.target.value,
                        })
                      }
                    >
                      <option value="mcq">Multiple Choice (MCQ)</option>
                      <option value="descriptive">Descriptive</option>
                      <option value="coding">Coding</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Question Text</label>
                    <textarea
                      value={questionData.question_text}
                      onChange={(e) =>
                        setQuestionData({
                          ...questionData,
                          question_text: e.target.value,
                        })
                      }
                      placeholder="Enter the question"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Points</label>
                    <input
                      type="number"
                      value={questionData.points}
                      onChange={(e) =>
                        setQuestionData({
                          ...questionData,
                          points: Number.parseInt(e.target.value),
                        })
                      }
                      min="1"
                      required
                    />
                  </div>

                  {questionData.question_type === "mcq" && (
                    <>
                      <div className="form-group">
                        <label>MCQ Options</label>
                        {questionData.mcq_options.map((option, index) => (
                          <input
                            key={index}
                            type="text"
                            value={option}
                            onChange={(e) => {
                              const newOptions = [...questionData.mcq_options];
                              newOptions[index] = e.target.value;
                              setQuestionData({
                                ...questionData,
                                mcq_options: newOptions,
                              });
                            }}
                            placeholder={`Option ${index + 1}`}
                            style={{ marginBottom: "10px" }}
                          />
                        ))}
                      </div>
                      <div className="form-group">
                        <label>Correct Answer (Option number 1-4)</label>
                        <select
                          value={questionData.correct_answer}
                          onChange={(e) =>
                            setQuestionData({
                              ...questionData,
                              correct_answer: e.target.value,
                            })
                          }
                          required
                        >
                          <option value="">Select correct option</option>
                          <option value="1">Option 1</option>
                          <option value="2">Option 2</option>
                          <option value="3">Option 3</option>
                          <option value="4">Option 4</option>
                        </select>
                      </div>
                    </>
                  )}

                  <button type="submit" className="btn btn-primary">
                    Add Question
                  </button>
                </form>
              )}
            </div>

            {showBulkImportModal && (
              <BulkImportModal
                examId={selectedExamForQuestions}
                token={token}
                onClose={() => setShowBulkImportModal(false)}
                onSuccess={() => {
                  fetchExamQuestions(selectedExamForQuestions);
                  setShowBulkImportModal(false);
                }}
                API_URL={API_URL}
              />
            )}

            {examQuestions.length > 0 && (
              <div className="table-container" style={{ marginTop: "30px" }}>
                <h3 style={{ marginBottom: "20px", color: "var(--primary)" }}>
                  Questions in this Exam
                </h3>
                <table>
                  <thead>
                    <tr>
                      <th>Question</th>
                      <th>Type</th>
                      <th>Points</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examQuestions.map((q, index) => (
                      <tr key={index}>
                        <td>{q.question_text}</td>
                        <td>{q.question_type.toUpperCase()}</td>
                        <td>{q.points}</td>
                        <td className="action-buttons">
                          <button
                            onClick={() => handleEditQuestion(q)}
                            className="btn btn-primary"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="btn btn-danger"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {activeTab === "students" && (
          <div className="table-container">
            <h3 style={{ marginBottom: "20px", color: "var(--primary)" }}>
              All Students
            </h3>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Joined</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.id}>
                    <td>{student.name}</td>
                    <td>{student.email}</td>
                    <td>{new Date(student.created_at).toLocaleDateString()}</td>
                    <td className="action-buttons">
                      <button
                        onClick={() => handleDeleteStudent(student.id)}
                        className="btn btn-danger"
                        style={{ fontSize: "12px", padding: "6px 12px" }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "assign" && (
          <div className="form-container">
            <h3>Assign Exam to Students</h3>
            {exams.filter((e) => e.status === "published").length === 0 && (
              <div
                style={{
                  background: "#fff3cd",
                  padding: "10px",
                  borderRadius: "4px",
                  marginBottom: "20px",
                  color: "#856404",
                }}
              >
                No published exams available. Please create and publish an exam
                first.
              </div>
            )}

            <div className="form-group">
              <label>Select Exam</label>
              <select
                value={selectedExamForQuestions || ""}
                onChange={(e) => setSelectedExamForQuestions(e.target.value)}
              >
                <option value="">Choose an exam...</option>
                {exams
                  .filter((e) => e.status === "published")
                  .map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.title}
                    </option>
                  ))}
              </select>
            </div>

            <div className="form-group" style={{ marginTop: "20px" }}>
              <label>
                Select Students ({selectedStudents.length} selected)
              </label>
              <div
                style={{
                  border: "1px solid #ddd",
                  borderRadius: "8px",
                  maxHeight: "300px",
                  overflowY: "auto",
                  padding: "10px",
                  backgroundColor: "#f9f9f9",
                }}
              >
                {students.length === 0 ? (
                  <p
                    style={{
                      color: "#666",
                      textAlign: "center",
                      padding: "20px",
                    }}
                  >
                    No students found
                  </p>
                ) : (
                  students.map((student) => (
                    <div
                      key={student.id}
                      onClick={() => toggleStudentSelection(student.email)}
                      style={{
                        padding: "12px",
                        marginBottom: "8px",
                        border: selectedStudents.includes(student.email)
                          ? "2px solid #667eea"
                          : "1px solid #ddd",
                        borderRadius: "6px",
                        cursor: "pointer",
                        backgroundColor: selectedStudents.includes(
                          student.email,
                        )
                          ? "#f0f4ff"
                          : "white",
                        transition: "all 0.2s",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                      onMouseEnter={(e) => {
                        if (!selectedStudents.includes(student.email)) {
                          e.currentTarget.style.backgroundColor = "#f5f5f5";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!selectedStudents.includes(student.email)) {
                          e.currentTarget.style.backgroundColor = "white";
                        }
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: "600", marginBottom: "2px" }}>
                          {student.name}
                        </div>
                        <div style={{ fontSize: "12px", color: "#666" }}>
                          {student.email}
                        </div>
                      </div>
                      {selectedStudents.includes(student.email) && (
                        <span style={{ color: "#667eea", fontSize: "20px" }}>
                          ✓
                        </span>
                      )}
                    </div>
                  ))
                )}
              </div>
              {selectedStudents.length > 0 && (
                <div
                  style={{ marginTop: "10px", fontSize: "12px", color: "#666" }}
                >
                  <strong>Selected:</strong> {selectedStudents.join(", ")}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
              <button
                onClick={handleAssignExam}
                className="btn btn-primary"
                disabled={
                  !selectedExamForQuestions || selectedStudents.length === 0
                }
              >
                Assign Exam to {selectedStudents.length} Student(s)
              </button>
              {selectedStudents.length > 0 && (
                <button
                  onClick={() => setSelectedStudents([])}
                  className="btn btn-secondary"
                >
                  Clear Selection
                </button>
              )}
            </div>
          </div>
        )}

        {activeTab === "assignments" && (
          <div className="monitoring-container">
            <h3>Exam Assignments Management</h3>
            <div className="table-container" style={{ marginTop: "20px" }}>
              {examAssignments.length === 0 ? (
                <p
                  style={{
                    textAlign: "center",
                    color: "#666",
                    padding: "40px",
                  }}
                >
                  No exam assignments found
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Email</th>
                      <th>Exam</th>
                      <th>Assigned At</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examAssignments.map((assignment) => (
                      <tr key={assignment.id}>
                        <td>{assignment.student_name}</td>
                        <td>{assignment.student_email}</td>
                        <td>{assignment.exam_title}</td>
                        <td>
                          {new Date(assignment.assigned_at).toLocaleString()}
                        </td>
                        <td>
                          <span
                            style={{
                              padding: "4px 12px",
                              borderRadius: "12px",
                              fontSize: "12px",
                              fontWeight: "600",
                              backgroundColor: assignment.is_active
                                ? "#d4edda"
                                : "#f8d7da",
                              color: assignment.is_active
                                ? "#155724"
                                : "#721c24",
                            }}
                          >
                            {assignment.is_active ? "Active" : "Deactivated"}
                          </span>
                        </td>
                        <td className="action-buttons">
                          <button
                            onClick={() =>
                              handleToggleAssignment(
                                assignment.id,
                                assignment.is_active,
                              )
                            }
                            className={
                              assignment.is_active
                                ? "btn btn-secondary"
                                : "btn btn-primary"
                            }
                            style={{ fontSize: "12px", padding: "6px 12px" }}
                          >
                            {assignment.is_active ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(
                                `${
                                  process.env.REACT_APP_FRONTEND_URL ||
                                  "http://localhost:3000"
                                }/exam/${assignment.access_link}`,
                              );
                              alert("Link copied to clipboard!");
                            }}
                            className="btn btn-primary"
                            style={{ fontSize: "12px", padding: "6px 12px" }}
                          >
                            Copy Link
                          </button>
                          <button
                            onClick={() =>
                              handleDeleteAssignment(assignment.id)
                            }
                            className="btn btn-danger"
                            style={{ fontSize: "12px", padding: "6px 12px" }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === "monitoring" && renderMonitoringTab()}

        {activeTab === "reattempts" && (
          <div className="monitoring-container">
            <h3>Re-attempt Requests</h3>
            {reattemptRequests.length === 0 ? (
              <div className="card">
                <p>No re-attempt requests pending.</p>
              </div>
            ) : (
              <div className="table-container" style={{ marginTop: "20px" }}>
                <table>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Email</th>
                      <th>Exam</th>
                      <th>Reason</th>
                      <th>Status</th>
                      <th>Requested At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reattemptRequests.map((request) => (
                      <tr key={request.id}>
                        <td>{request.student_name}</td>
                        <td>{request.student_email}</td>
                        <td>{request.exam_title}</td>
                        <td style={{ maxWidth: "300px" }}>{request.reason}</td>
                        <td>
                          <span
                            className={`status-badge ${
                              request.status === "pending"
                                ? "pending"
                                : request.status === "approved"
                                  ? "approved"
                                  : "rejected"
                            }`}
                          >
                            {request.status}
                          </span>
                        </td>
                        <td>{new Date(request.created_at).toLocaleString()}</td>
                        <td>
                          {request.status === "pending" && (
                            <div className="action-buttons">
                              <button
                                onClick={() => {
                                  const response = prompt(
                                    "Enter response (optional):",
                                  );
                                  handleReattemptResponse(
                                    request.id,
                                    "approve",
                                    response || "",
                                  );
                                }}
                                className="btn btn-primary"
                                style={{
                                  fontSize: "12px",
                                  padding: "6px 12px",
                                }}
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => {
                                  const response = prompt(
                                    "Enter rejection reason (optional):",
                                  );
                                  handleReattemptResponse(
                                    request.id,
                                    "reject",
                                    response || "",
                                  );
                                }}
                                className="btn btn-danger"
                                style={{
                                  fontSize: "12px",
                                  padding: "6px 12px",
                                }}
                              >
                                Reject
                              </button>
                            </div>
                          )}
                          {request.admin_response && (
                            <div
                              style={{
                                fontSize: "12px",
                                color: "#666",
                                fontStyle: "italic",
                              }}
                            >
                              {request.admin_response}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === "analytics" && (
          <div className="monitoring-container">
            <h3>Student Exam Analytics</h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "20px",
                marginTop: "20px",
              }}
            >
              <div className="form-container">
                <h4>Select Exam & Student</h4>
                <div className="form-group">
                  <label>Select Exam</label>
                  <select
                    value={selectedExamForAnalytics || ""}
                    onChange={(e) => {
                      setSelectedExamForAnalytics(e.target.value);
                      setStudentAnalytics(null);
                    }}
                  >
                    <option value="">Choose an exam...</option>
                    {exams.map((exam) => (
                      <option key={exam.id} value={exam.id}>
                        {exam.title}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedExamForAnalytics && (
                  <div className="form-group">
                    <label>Select Student</label>
                    <select
                      value={selectedStudentForAnalytics || ""}
                      onChange={(e) => {
                        setSelectedStudentForAnalytics(e.target.value);
                        if (e.target.value) {
                          fetchStudentAnalytics(
                            selectedExamForAnalytics,
                            e.target.value,
                          );
                        }
                      }}
                    >
                      <option value="">Choose a student...</option>
                      {students.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.name} ({student.email})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {studentAnalytics && (
                <div className="form-container">
                  <h4>Analytics Results</h4>
                  <div style={{ marginBottom: "20px" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "10px",
                      }}
                    >
                      <span>Score:</span>
                      <strong
                        style={{
                          color:
                            studentAnalytics.attempt.score >=
                            studentAnalytics.attempt.passing_score
                              ? "#28a745"
                              : "#dc3545",
                        }}
                      >
                        {studentAnalytics.attempt.score}%
                      </strong>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "10px",
                      }}
                    >
                      <span>Correct Answers:</span>
                      <strong>
                        {studentAnalytics.correct_answers}/
                        {studentAnalytics.total_questions}
                      </strong>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "10px",
                      }}
                    >
                      <span>Wrong Answers:</span>
                      <strong style={{ color: "#dc3545" }}>
                        {studentAnalytics.wrong_answers}
                      </strong>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "10px",
                      }}
                    >
                      <span>Unanswered:</span>
                      <strong>{studentAnalytics.unanswered}</strong>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: "10px",
                      }}
                    >
                      <span>Violations:</span>
                      <strong style={{ color: "#ff9800" }}>
                        {studentAnalytics?.violations?.length || 0}
                      </strong>
                    </div>
                  </div>

                  <div style={{ maxHeight: "400px", overflowY: "auto" }}>
                    <h5>Question Analysis</h5>
                    {studentAnalytics.analytics.map((q, idx) => (
                      <div
                        key={q.question_id}
                        style={{
                          padding: "10px",
                          marginBottom: "10px",
                          border: `2px solid ${q.is_correct ? "#28a745" : "#dc3545"}`,
                          borderRadius: "8px",
                          backgroundColor: q.is_correct ? "#f8fff9" : "#fff8f8",
                        }}
                      >
                        <div
                          style={{ fontWeight: "bold", marginBottom: "5px" }}
                        >
                          Q{idx + 1}:{" "}
                          {q.question?.substring(0, 50) ||
                            "Question text unavailable"}
                          ...
                        </div>
                        <div style={{ fontSize: "12px", color: "#666" }}>
                          <div>
                            Your Answer: {q.student_answer || "Not answered"}
                          </div>
                          {q.correct_answer && (
                            <div>Correct Answer: {q.correct_answer}</div>
                          )}
                          <div>
                            Points: {q.points_earned}/{q.points} (
                            {q.is_correct ? "✓ Correct" : "✗ Wrong"})
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "examHistory" && (
          <div className="monitoring-container">
            <h3>Exam History & Records</h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 2fr",
                gap: "20px",
                marginTop: "20px",
              }}
            >
              <div className="form-container">
                <h4>All Exam Attempts</h4>
                {allExamAttempts.length === 0 ? (
                  <p style={{ color: "#666" }}>No exam attempts found</p>
                ) : (
                  <div style={{ maxHeight: "600px", overflowY: "auto" }}>
                    {allExamAttempts.map((attempt) => (
                      <div
                        key={attempt.id}
                        onClick={() => fetchAttemptHistory(attempt.id)}
                        style={{
                          padding: "12px",
                          marginBottom: "10px",
                          border:
                            selectedAttemptForHistory?.id === attempt.id
                              ? "2px solid #667eea"
                              : "1px solid #ddd",
                          borderRadius: "8px",
                          cursor: "pointer",
                          backgroundColor:
                            selectedAttemptForHistory?.id === attempt.id
                              ? "#f0f4ff"
                              : "white",
                          transition: "all 0.3s",
                          position: "relative", // Needed for absolute positioning of delete button
                        }}
                      >
                        <div
                          style={{
                            fontWeight: "bold",
                            fontSize: "14px",
                            marginBottom: "4px",
                          }}
                        >
                          {attempt.student_name || "Unknown"}
                        </div>
                        <div
                          style={{
                            fontSize: "12px",
                            color: "#666",
                            marginBottom: "4px",
                          }}
                        >
                          {attempt.exam_title || "Unknown Exam"}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginTop: "8px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "11px",
                              padding: "3px 8px",
                              borderRadius: "12px",
                              background:
                                attempt.status === "completed"
                                  ? "#d4edda"
                                  : attempt.status === "in_progress"
                                    ? "#fff3cd"
                                    : "#f8d7da",
                              color:
                                attempt.status === "completed"
                                  ? "#155724"
                                  : attempt.status === "in_progress"
                                    ? "#856404"
                                    : "#721c24",
                              fontWeight: "600",
                            }}
                          >
                            {attempt.status || "Unknown"}
                          </span>
                          {attempt.score !== null && (
                            <span
                              style={{
                                fontSize: "12px",
                                fontWeight: "600",
                                color:
                                  attempt.score >= 40 ? "#28a745" : "#dc3545",
                              }}
                            >
                              Score: {attempt.score}%
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#999",
                            marginTop: "4px",
                          }}
                        >
                          {attempt.start_time &&
                            new Date(attempt.start_time).toLocaleString()}
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent triggering the parent onClick
                            handleDeleteExamAttempt(attempt.id);
                          }}
                          className="btn btn-danger"
                          style={{
                            position: "absolute",
                            top: "10px",
                            right: "10px",
                            fontSize: "10px",
                            padding: "4px 8px",
                            backgroundColor: "#dc3545",
                            color: "white",
                            border: "none",
                            borderRadius: "4px",
                            cursor: "pointer",
                          }}
                          title="Delete Attempt"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedAttemptForHistory && (
                <div className="form-container">
                  <h4>Attempt Details</h4>
                  <div style={{ maxHeight: "600px", overflowY: "auto" }}>
                    <h5>
                      Screenshots (
                      {selectedAttemptForHistory.captures?.length || 0})
                    </h5>
                    {selectedAttemptForHistory.captures &&
                    selectedAttemptForHistory.captures.length > 0 ? (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fill, minmax(150px, 1fr))",
                          gap: "10px",
                          marginBottom: "20px",
                        }}
                      >
                        {selectedAttemptForHistory.captures.map(
                          (capture, idx) => (
                            <img
                              key={idx}
                              src={capture.capture_data || "/placeholder.svg"}
                              alt={`Screenshot ${idx + 1}`}
                              style={{
                                width: "100%",
                                border: "1px solid #ddd",
                                borderRadius: "8px",
                                cursor: "pointer",
                                transition: "transform 0.2s",
                              }}
                              onClick={() => {
                                const newWindow = window.open();
                                newWindow.document.write(
                                  `<img src="${capture.capture_data}" style="max-width:100%;height:auto;" />`,
                                );
                              }}
                              onMouseEnter={(e) =>
                                (e.target.style.transform = "scale(1.05)")
                              }
                              onMouseLeave={(e) =>
                                (e.target.style.transform = "scale(1)")
                              }
                              title={new Date(
                                capture.captured_at,
                              ).toLocaleString()}
                            />
                          ),
                        )}
                      </div>
                    ) : (
                      <p style={{ color: "#999" }}>No screenshots available</p>
                    )}

                    <h5>
                      Camera Recordings (
                      {selectedAttemptForHistory.streams?.length || 0})
                    </h5>
                    {selectedAttemptForHistory.streams &&
                    selectedAttemptForHistory.streams.length > 0 ? (
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fill, minmax(150px, 1fr))",
                          gap: "10px",
                          marginBottom: "20px",
                        }}
                      >
                        {selectedAttemptForHistory.streams.map(
                          (stream, idx) => (
                            <img
                              key={idx}
                              src={stream.stream_data || "/placeholder.svg"}
                              alt={`Camera frame ${idx + 1}`}
                              style={{
                                width: "100%",
                                border: "1px solid #28a745",
                                borderRadius: "8px",
                                cursor: "pointer",
                                transition: "transform 0.2s",
                              }}
                              onClick={() => {
                                const newWindow = window.open();
                                newWindow.document.write(
                                  `<img src="${stream.stream_data}" style="max-width:100%;height:auto;" />`,
                                );
                              }}
                              onMouseEnter={(e) =>
                                (e.target.style.transform = "scale(1.05)")
                              }
                              onMouseLeave={(e) =>
                                (e.target.style.transform = "scale(1)")
                              }
                              title={new Date(
                                stream.created_at,
                              ).toLocaleString()}
                            />
                          ),
                        )}
                      </div>
                    ) : (
                      <p style={{ color: "#999" }}>
                        No camera recordings available
                      </p>
                    )}

                    <h5>
                      Violations (
                      {selectedAttemptForHistory.violations?.length || 0})
                    </h5>
                    {selectedAttemptForHistory.violations &&
                    selectedAttemptForHistory.violations.length > 0 ? (
                      <div
                        style={{
                          backgroundColor: "#fff3cd",
                          padding: "15px",
                          borderRadius: "8px",
                        }}
                      >
                        {selectedAttemptForHistory.violations.map(
                          (violation, idx) => (
                            <div
                              key={idx}
                              style={{
                                padding: "8px 0",
                                borderBottom:
                                  idx <
                                  selectedAttemptForHistory.violations.length -
                                    1
                                    ? "1px solid #ffc107"
                                    : "none",
                              }}
                            >
                              <span
                                style={{ fontWeight: "600", color: "#856404" }}
                              >
                                ⚠ {violation.violation_type}
                              </span>
                              <span
                                style={{
                                  fontSize: "12px",
                                  color: "#856404",
                                  marginLeft: "10px",
                                }}
                              >
                                {new Date(
                                  violation.created_at || violation.detected_at,
                                ).toLocaleString()}
                              </span>
                              {violation.description && (
                                <div
                                  style={{
                                    fontSize: "12px",
                                    color: "#856404",
                                    marginTop: "4px",
                                  }}
                                >
                                  {violation.description}
                                </div>
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    ) : (
                      <p style={{ color: "#999" }}>No violations recorded</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Modal */}
      {fullscreenView && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.95)",
            zIndex: 9999,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
          onClick={() => setFullscreenView(null)}
        >
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {fullscreenView === "screen" &&
              studentScreenCaptures.length > 0 && (
                <img
                  src={
                    studentScreenCaptures[studentScreenCaptures.length - 1]
                      .capture_data || "/placeholder.svg"
                  }
                  alt="Fullscreen screen"
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                    borderRadius: "8px",
                  }}
                />
              )}
            {fullscreenView === "camera" && liveCameraStreams.length > 0 && (
              <img
                src={
                  liveCameraStreams[liveCameraStreams.length - 1]
                    ?.stream_data || "/placeholder.svg"
                }
                alt="Fullscreen camera"
                style={{
                  maxWidth: "100%",
                  maxHeight: "100%",
                  objectFit: "contain",
                  borderRadius: "8px",
                }}
              />
            )}
            <button
              onClick={() => setFullscreenView(null)}
              style={{
                position: "absolute",
                top: "20px",
                right: "20px",
                background: "rgba(255, 255, 255, 0.9)",
                border: "none",
                borderRadius: "50%",
                width: "50px",
                height: "50px",
                fontSize: "24px",
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Edit Exam</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleUpdateExam();
              }}
            >
              <div className="form-group">
                <label>Title</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                />
              </div>
              <div className="form-group">
                <label>Duration (minutes)</label>
                <input
                  type="number"
                  value={formData.duration_minutes}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      duration_minutes: Number.parseInt(e.target.value),
                    })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label>Passing Score (%)</label>
                <input
                  type="number"
                  value={formData.passing_score}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      passing_score: Number.parseInt(e.target.value),
                    })
                  }
                  required
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  Update Exam
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditQuestionModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowEditQuestionModal(false)}
        >
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Edit Question</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleUpdateQuestion();
              }}
            >
              <div className="form-group">
                <label>Question Type</label>
                <select
                  value={questionFormData.question_type}
                  onChange={(e) =>
                    setQuestionFormData({
                      ...questionFormData,
                      question_type: e.target.value,
                    })
                  }
                >
                  <option value="mcq">Multiple Choice (MCQ)</option>
                  <option value="descriptive">Descriptive</option>
                  <option value="coding">Coding</option>
                </select>
              </div>

              <div className="form-group">
                <label>Question Text</label>
                <textarea
                  value={questionFormData.question_text}
                  onChange={(e) =>
                    setQuestionFormData({
                      ...questionFormData,
                      question_text: e.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label>Points</label>
                <input
                  type="number"
                  value={questionFormData.points}
                  onChange={(e) =>
                    setQuestionFormData({
                      ...questionFormData,
                      points: Number.parseInt(e.target.value),
                    })
                  }
                  min="1"
                  required
                />
              </div>

              {questionFormData.question_type === "mcq" && (
                <>
                  <div className="form-group">
                    <label>MCQ Options</label>
                    {questionFormData.mcq_options.map((option, index) => (
                      <input
                        key={index}
                        type="text"
                        value={option}
                        onChange={(e) => {
                          const newOptions = [...questionFormData.mcq_options];
                          newOptions[index] = e.target.value;
                          setQuestionFormData({
                            ...questionFormData,
                            mcq_options: newOptions,
                          });
                        }}
                        placeholder={`Option ${index + 1}`}
                        style={{ marginBottom: "10px" }}
                      />
                    ))}
                  </div>
                  <div className="form-group">
                    <label>Correct Answer (Option number 1-4)</label>
                    <select
                      value={questionFormData.correct_answer}
                      onChange={(e) =>
                        setQuestionFormData({
                          ...questionFormData,
                          correct_answer: e.target.value,
                        })
                      }
                      required
                    >
                      <option value="">Select correct option</option>
                      <option value="1">Option 1</option>
                      <option value="2">Option 2</option>
                      <option value="3">Option 3</option>
                      <option value="4">Option 4</option>
                    </select>
                  </div>
                </>
              )}

              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  Update Question
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditQuestionModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
