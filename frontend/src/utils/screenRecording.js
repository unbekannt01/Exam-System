import html2canvas from "html2canvas"

let recordingInterval = null
const screenShots = []

export const startScreenRecording = async (examAttemptId, token, apiUrl) => {
  try {
    // Capture screenshot every 5 seconds
    recordingInterval = setInterval(async () => {
      try {
        const canvas = await html2canvas(document.body, {
          allowTaint: true,
          useCORS: true,
          backgroundColor: "#ffffff",
        })

        const imageData = canvas.toDataURL("image/jpeg", 0.6) // Compress to 60% quality

        // Send to backend
        await fetch(`${apiUrl}/api/monitoring/capture`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            exam_attempt_id: examAttemptId,
            screenshot: imageData,
            captured_at: new Date().toISOString(),
          }),
        })

        screenShots.push({
          data: imageData,
          timestamp: new Date().getTime(),
        })
      } catch (error) {
        console.error("[v0] Screen capture failed:", error)
      }
    }, 5000) // Capture every 5 seconds
  } catch (error) {
    console.error("[v0] Error starting screen recording:", error)
  }
}

export const stopScreenRecording = () => {
  if (recordingInterval) {
    clearInterval(recordingInterval)
  }
}

export const getScreenShots = () => {
  return screenShots
}
