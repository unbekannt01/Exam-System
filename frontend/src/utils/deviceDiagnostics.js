/* eslint-disable no-restricted-globals */
/**
 * Device Diagnostics Utility
 * Checks if camera, microphone, and screen sharing are available and working
 */

export const checkMediaDeviceSupport = async () => {
  const results = {
    browser: true,
    camera: false,
    microphone: false,
    screenShare: false,
    errors: [],
  }

  try {
    // Check browser support
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      results.browser = false
      results.errors.push("Your browser does not support media devices API")
      return results
    }

    // Check for HTTPS (required for getUserMedia)
    if (location.protocol !== "https:" && location.hostname !== "localhost") {
      results.errors.push("HTTPS is required for camera/microphone access (except localhost)")
    }

    // Enumerate available devices
    const devices = await navigator.mediaDevices.enumerateDevices()
    const videoDevices = devices.filter((d) => d.kind === "videoinput")
    const audioDevices = devices.filter((d) => d.kind === "audioinput")

    console.log(`[v0] Found ${videoDevices.length} camera(s) and ${audioDevices.length} microphone(s)`)

    // Test camera
    if (videoDevices.length > 0) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 } },
        })
        results.camera = true
        stream.getTracks().forEach((track) => track.stop())
        console.log("[v0] Camera test passed")
      } catch (err) {
        results.errors.push(`Camera test failed: ${err.message}`)
        console.error("[v0] Camera test error:", err)
      }
    } else {
      results.errors.push("No camera device found")
    }

    // Test microphone
    if (audioDevices.length > 0) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        results.microphone = true
        stream.getTracks().forEach((track) => track.stop())
        console.log("[v0] Microphone test passed")
      } catch (err) {
        results.errors.push(`Microphone test failed: ${err.message}`)
        console.error("[v0] Microphone test error:", err)
      }
    } else {
      results.errors.push("No microphone device found")
    }

    // Test screen sharing
    if (navigator.mediaDevices.getDisplayMedia) {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
        results.screenShare = true
        stream.getTracks().forEach((track) => track.stop())
        console.log("[v0] Screen sharing test passed")
      } catch (err) {
        // User might cancel the prompt, which is normal
        if (err.name === "NotAllowedError") {
          results.errors.push("Screen sharing was cancelled (this is normal if you didn't select a screen)")
        } else {
          results.errors.push(`Screen sharing test failed: ${err.message}`)
        }
        console.warn("[v0] Screen sharing test:", err.name)
      }
    } else {
      results.errors.push("Screen sharing not supported in this browser")
    }

    return results
  } catch (err) {
    results.errors.push(`Unexpected error during diagnosis: ${err.message}`)
    console.error("[v0] Diagnosis error:", err)
    return results
  }
}

export const generateDiagnosticReport = (results) => {
  let report = "Device Diagnostic Report:\n"
  report += "=".repeat(40) + "\n"
  report += `Browser Support: ${results.browser ? "✓" : "✗"}\n`
  report += `Camera: ${results.camera ? "✓" : "✗"}\n`
  report += `Microphone: ${results.microphone ? "✓" : "✗"}\n`
  report += `Screen Sharing: ${results.screenShare ? "✓" : "✗"}\n`
  report += "=".repeat(40) + "\n"

  if (results.errors.length > 0) {
    report += "Issues Found:\n"
    results.errors.forEach((err, i) => {
      report += `${i + 1}. ${err}\n`
    })
  } else {
    report += "All devices working correctly!\n"
  }

  return report
}

export const isReadyForExam = (results) => {
  return results.browser && results.camera && results.microphone && results.screenShare
}
