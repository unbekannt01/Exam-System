class FullScreenRecorder {
  constructor(onStatusChange) {
    this.mediaRecorder = null
    this.screenStream = null
    this.audioStream = null
    this.webcamStream = null
    this.chunks = []
    this.isRecording = false
    this.onStatusChange = onStatusChange
    this.recordingStartTime = null
    this.streamsAcquired = false
  }

  async startRecordingWithStreams(screenStream, webcamStream, audioStream) {
    try {
      this.screenStream = screenStream
      this.webcamStream = webcamStream
      this.audioStream = audioStream
      this.streamsAcquired = true

      await this._setupRecorder()
    } catch (error) {
      console.error("[v0] Failed to start recording with streams:", error)
      this.onStatusChange({
        status: "error",
        message: `Recording failed: ${error.message}`,
      })
    }
  }

  async startRecording() {
    if (this.streamsAcquired && this.screenStream) {
      console.log("[v0] Streams already acquired, starting recorder directly")
      await this._setupRecorder()
      return
    }

    try {
      // Request screen recording
      this.screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          mediaSource: "screen",
          cursor: "always",
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: true,
      })

      // Request audio from microphone
      this.audioStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      // Get webcam video
      this.webcamStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 320 },
          height: { ideal: 240 },
          facingMode: "user",
        },
        audio: false,
      })

      this.streamsAcquired = true
      await this._setupRecorder()
    } catch (error) {
      console.error("[v0] Failed to start recording:", error)
      this.onStatusChange({
        status: "error",
        message: `Recording failed: ${error.message}`,
      })
    }
  }

  async _setupRecorder() {
    try {
      const audioContext = new (window.AudioContext || window.webkitAudioContext)()
      const audioDestination = audioContext.createMediaStreamDestination()

      if (this.audioStream) {
        const audioSource = audioContext.createMediaStreamAudioSource(this.audioStream)
        audioSource.connect(audioDestination)
      }

      // Combine streams - screen video + audio (microphone + system)
      const screenVideo = this.screenStream.getVideoTracks()[0]
      const screenAudio = this.screenStream.getAudioTracks()[0]

      const combinedStream = new MediaStream()
      combinedStream.addTrack(screenVideo)

      // Add screen audio if available
      if (screenAudio) {
        audioDestination.stream.addTrack(screenAudio)
      }

      // Add microphone audio
      if (this.audioStream) {
        this.audioStream.getAudioTracks().forEach((track) => {
          audioDestination.stream.addTrack(track)
        })
      }

      // Add webcam video
      if (this.webcamStream) {
        this.webcamStream.getVideoTracks().forEach((track) => {
          combinedStream.addTrack(track)
        })
      }

      // Create main stream with screen video, webcam video, and combined audio
      const mainStream = new MediaStream()
      mainStream.addTrack(screenVideo)
      combinedStream.getTracks().forEach((track) => {
        mainStream.addTrack(track)
      })

      // Check for supported mime types
      const mimeTypes = [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm",
        "video/mp4",
      ]

      let selectedMimeType = "video/webm"
      for (const mimeType of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mimeType)) {
          selectedMimeType = mimeType
          break
        }
      }

      console.log("[v0] Using mime type:", selectedMimeType)

      this.mediaRecorder = new MediaRecorder(mainStream, {
        mimeType: selectedMimeType,
        videoBitsPerSecond: 2500000,
      })

      this.chunks = []
      this.recordingStartTime = Date.now()

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.chunks.push(event.data)
        }
      }

      this.mediaRecorder.onstop = async () => {
        const mimeType = this.mediaRecorder.mimeType || "video/webm"
        const blob = new Blob(this.chunks, { type: mimeType })
        const formData = new FormData()

        const extension = mimeType.includes("mp4") ? "mp4" : "webm"
        formData.append("recording", blob, `recording.${extension}`)
        formData.append("timestamp", new Date().toISOString())
        formData.append("duration", Math.floor((Date.now() - this.recordingStartTime) / 1000))

        const token = localStorage.getItem("token")
        const API_URL = process.env.REACT_APP_API_URL || "http://localhost:3001"

        try {
          const response = await fetch(`${API_URL}/api/student/recording`, {
            method: "POST",
            body: formData,
            headers: {
              Authorization: `Bearer ${token}`,
            },
          })

          if (response.ok) {
            const data = await response.json()
            console.log("[v0] Recording uploaded successfully:", data)
            this.onStatusChange({
              status: "uploaded",
              message: "Recording uploaded successfully",
            })
          } else {
            const errorData = await response.json()
            console.error("[v0] Upload failed:", errorData)
            throw new Error(errorData.error || "Upload failed")
          }
        } catch (error) {
          console.error("[v0] Upload failed:", error)
          this.onStatusChange({
            status: "error",
            message: "Failed to upload recording: " + error.message,
          })
        }
      }

      this.mediaRecorder.onerror = (event) => {
        console.error("[v0] Recording error:", event.error)
        this.onStatusChange({
          status: "error",
          message: "Recording error occurred",
        })
      }

      this.mediaRecorder.start(1000) // Record in 1-second chunks
      this.isRecording = true

      this.onStatusChange({
        status: "recording",
        message: "Recording started - Screen + Webcam + Audio",
      })
    } catch (error) {
      console.error("[v0] Failed to setup recorder:", error)
      this.onStatusChange({
        status: "error",
        message: `Recorder setup failed: ${error.message}`,
      })
    }
  }

  stopRecording() {
    if (!this.isRecording) return

    this.isRecording = false

    if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
      this.mediaRecorder.stop()
    }

    // Stop all streams
    if (this.screenStream) {
      this.screenStream.getTracks().forEach((track) => track.stop())
    }
    if (this.audioStream) {
      this.audioStream.getTracks().forEach((track) => track.stop())
    }
    if (this.webcamStream) {
      this.webcamStream.getTracks().forEach((track) => track.stop())
    }

    this.streamsAcquired = false
    this.screenStream = null
    this.audioStream = null
    this.webcamStream = null

    this.onStatusChange({
      status: "stopped",
      message: "Recording stopped",
    })
  }

  getStatus() {
    return {
      isRecording: this.isRecording,
      hasStarted: this.recordingStartTime !== null,
    }
  }
}

export default FullScreenRecorder
