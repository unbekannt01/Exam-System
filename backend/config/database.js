import pg from "pg"
import dotenv from "dotenv"

dotenv.config()
const { Pool } = pg

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
})

pool.on("error", (err) => {
  console.error("[v0] Unexpected error on idle client", err)
})

export async function initializeDatabase() {
  try {
    // Test connection
    await pool.query("SELECT 1")
    console.log("[v0] Database connected successfully")

    await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`)

    // Use CREATE TABLE IF NOT EXISTS for all tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        email VARCHAR(255) UNIQUE NOT NULL,
        username VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'student',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS exams (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        title VARCHAR(255) NOT NULL,
        description TEXT,
        admin_id UUID REFERENCES users(id) ON DELETE CASCADE,
        duration_minutes INT NOT NULL,
        passing_score FLOAT DEFAULT 40,
        status VARCHAR(20) DEFAULT 'draft',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS questions (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
        question_type VARCHAR(50),
        question_text TEXT,
        points FLOAT DEFAULT 1
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS mcq_options (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        question_id UUID REFERENCES questions(id) ON DELETE CASCADE,
        option_text TEXT,
        is_correct BOOLEAN DEFAULT false
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS student_exam_assignments (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
        student_id UUID REFERENCES users(id) ON DELETE CASCADE,
        access_link TEXT UNIQUE,
        exam_started BOOLEAN DEFAULT false,
        exam_completed BOOLEAN DEFAULT false,
        can_reattempt BOOLEAN DEFAULT false,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS exam_attempts (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_id UUID REFERENCES exams(id),
        student_id UUID REFERENCES users(id),
        start_time TIMESTAMP,
        end_time TIMESTAMP,
        score INT,
        status VARCHAR(50),
        earned_points INT DEFAULT 0,
        total_points INT DEFAULT 0
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS student_answers (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_attempt_id UUID REFERENCES exam_attempts(id) ON DELETE CASCADE,
        question_id UUID REFERENCES questions(id),
        answer_text TEXT,
        is_correct BOOLEAN,
        points_earned INT
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS violation_logs (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_attempt_id UUID REFERENCES exam_attempts(id) ON DELETE CASCADE,
        violation_type VARCHAR(255) NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS reattempt_requests (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        student_id UUID REFERENCES users(id) ON DELETE CASCADE,
        exam_id UUID REFERENCES exams(id) ON DELETE CASCADE,
        reason TEXT,
        status VARCHAR(50) DEFAULT 'pending',
        admin_response TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS video_recordings (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_attempt_id UUID REFERENCES exam_attempts(id) ON DELETE CASCADE,
        recording_type VARCHAR(50) DEFAULT 'screen_and_webcam',
        video_data BYTEA,
        video_size BIGINT,
        duration_seconds INT,
        mime_type VARCHAR(100) DEFAULT 'video/webm',
        file_format VARCHAR(10) DEFAULT 'webm',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS camera_streams (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_attempt_id UUID REFERENCES exam_attempts(id) ON DELETE CASCADE,
        stream_data TEXT,
        stream_type VARCHAR(50) DEFAULT 'camera',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS screen_captures (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_attempt_id UUID REFERENCES exam_attempts(id) ON DELETE CASCADE,
        capture_data TEXT,
        captured_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    await pool.query(`
      CREATE TABLE IF NOT EXISTS screen_recordings (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        exam_attempt_id UUID REFERENCES exam_attempts(id) ON DELETE CASCADE,
        screenshot_path TEXT,
        captured_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `)

    try {
      await pool.query(`ALTER TABLE exam_attempts ADD COLUMN IF NOT EXISTS earned_points INT DEFAULT 0;`)
      await pool.query(`ALTER TABLE exam_attempts ADD COLUMN IF NOT EXISTS total_points INT DEFAULT 0;`)
    } catch (e) {
      // Columns may already exist
    }

    try {
      await pool.query(`ALTER TABLE exam_attempts ADD COLUMN IF NOT EXISTS started_at TIMESTAMP;`)
      await pool.query(`UPDATE exam_attempts SET started_at = start_time WHERE started_at IS NULL;`)
    } catch (e) {
      // Column may already exist
    }

    console.log("[v0] Database tables initialized successfully")
  } catch (err) {
    console.error("[v0] Database initialization error:", err.message)
    throw err
  }
}

// Only run initialization if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  initializeDatabase().then(() => process.exit(0))
}

export default pool
