import html2canvas from "html2canvas"

export const startScreenCapture = async () => {
  try {
    const canvas = await html2canvas(document.body, {
      allowTaint: true,
      useCORS: true,
    })
    return canvas.toDataURL("image/png")
  } catch (error) {
    console.error("Error capturing screen:", error)
    return null
  }
}

export const captureScreenPeriodically = (intervalMs, callback) => {
  const interval = setInterval(async () => {
    const screenshot = await startScreenCapture()
    if (screenshot) {
      callback(screenshot)
    }
  }, intervalMs)

  return () => clearInterval(interval)
}
