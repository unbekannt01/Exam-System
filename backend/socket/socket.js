export default function initializeSocket(io) {
  const examRooms = new Map()

  io.on("connection", (socket) => {
    // Join exam monitoring room
    socket.on("join-exam-monitoring", (examId) => {
      socket.join(`exam-${examId}`)
    })

    // Send screen capture
    socket.on("send-screen-capture", (data) => {
      const { examId, studentId, screenshot } = data
      io.to(`exam-${examId}`).emit("receive-screen-capture", {
        studentId,
        screenshot,
        timestamp: new Date(),
      })
    })

    // Report violation
    socket.on("report-violation", (data) => {
      const { examId, studentId, violationType } = data
      io.to(`exam-${examId}`).emit("violation-detected", {
        studentId,
        violationType,
        timestamp: new Date(),
      })
    })

    socket.on("disconnect", () => {
      // User disconnected
    })
  })
}
