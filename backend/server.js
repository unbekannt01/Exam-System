import express from "express"
import cors from "cors"
import helmet from "helmet"
import dotenv from "dotenv"
import { createServer } from "http"
import { Server } from "socket.io"
import authRoutes from "./routes/auth.routes.js"
import examRoutes from "./routes/exam.routes.js"
import studentRoutes from "./routes/student.routes.js"
import adminRoutes from "./routes/admin.routes.js"
import questionsRoutes from "./routes/questions.routes.js"
import recordingRoutes from "./routes/recording.routes.js"
import monitoringRoutes from "./routes/monitoring.routes.js"
import initializeSocket from "./socket/socket.js"
import { initializeDatabase } from "./config/database.js"
import { initializeSessionManagement } from "./middleware/sessionManagement.middleware.js"

dotenv.config()

// Initialize database
await initializeDatabase()
await initializeSessionManagement()

const app = express()
const httpServer = createServer(app)
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST"],
  },
})

// Middleware
app.use(cors())
app.use(helmet())
app.use(express.json({ limit: "500mb" }))
app.use(express.urlencoded({ extended: true, limit: "500mb" }))

// Make io available to routes
app.use((req, res, next) => {
  req.io = io
  next()
})

// Routes
app.use("/api/auth", authRoutes)
app.use("/api/exams", examRoutes)
app.use("/api/student", studentRoutes)
app.use("/api/admin", adminRoutes)
app.use("/api/questions", questionsRoutes)
app.use("/api/recordings", recordingRoutes)
app.use("/api/monitoring", monitoringRoutes)

app.use("/exam", examRoutes)

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "Backend is running" })
})

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("[v0] Backend error:", err.message, err.stack)
  res.status(500).json({
    error: "Internal server error",
    message: process.env.NODE_ENV === "development" ? err.message : undefined,
  })
})

// Start server
const PORT = process.env.PORT || 3001

const startServer = async () => {
  await initializeDatabase()

  // Socket.io initialization
  initializeSocket(io)

  httpServer.listen(PORT, () => {
    console.log(`[v0] Server running on port ${PORT}`)
  })
}

startServer()

export default app
