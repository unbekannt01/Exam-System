export const requestFullscreen = async () => {
  try {
    const element = document.documentElement
    if (element.requestFullscreen) {
      await element.requestFullscreen()
    }
  } catch (error) {
    console.error("Error requesting fullscreen:", error)
  }
}

export const preventFullscreenExit = () => {
  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault()
      return false
    }
  }

  document.addEventListener("keydown", handleKeyDown)

  return () => {
    document.removeEventListener("keydown", handleKeyDown)
  }
}

export const preventTabSwitch = () => {
  const handleVisibilityChange = () => {
    if (document.hidden) {
      console.warn("Tab switch detected - violation recorded")
    }
  }

  document.addEventListener("visibilitychange", handleVisibilityChange)

  return () => {
    document.removeEventListener("visibilitychange", handleVisibilityChange)
  }
}

export const preventDevTools = () => {
  const handleKeyDown = (e) => {
    if (
      (e.ctrlKey && e.shiftKey && e.key === "I") ||
      (e.ctrlKey && e.key === "Shift" && e.key === "C") ||
      e.key === "F12"
    ) {
      e.preventDefault()
      console.warn("Dev tools access attempted - violation recorded")
      return false
    }
  }

  document.addEventListener("keydown", handleKeyDown)

  return () => {
    document.removeEventListener("keydown", handleKeyDown)
  }
}
