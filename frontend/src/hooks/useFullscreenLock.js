"use client"

import { useEffect } from "react"

export const useFullscreenLock = (onViolation) => {
  useEffect(() => {
    // Request fullscreen on mount
    const requestFullscreen = async () => {
      try {
        const elem = document.documentElement
        if (elem.requestFullscreen) {
          await elem.requestFullscreen()
        }
      } catch (err) {
        console.log("Fullscreen request failed:", err)
      }
    }

    requestFullscreen()

    // Handle fullscreen exit
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        onViolation("fullscreen_exit")
        // Try to re-enter fullscreen
        requestFullscreen()
      }
    }

    // Handle ESC key
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onViolation("escape_key_pressed")
      }
      // Block DevTools (Ctrl/Cmd + Shift + I, Ctrl/Cmd + Shift + J, Ctrl/Cmd + Shift + C)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === "I" || e.key === "J" || e.key === "C")) {
        e.preventDefault()
        onViolation("devtools_attempt")
      }
      // Block F12
      if (e.key === "F12") {
        e.preventDefault()
        onViolation("devtools_attempt")
      }
    }

    // Handle visibility change (tab switching)
    const handleVisibilityChange = () => {
      if (document.hidden) {
        onViolation("tab_switch")
      }
    }

    // Handle right-click
    const handleContextMenu = (e) => {
      e.preventDefault()
      onViolation("right_click_attempt")
      return false
    }

    // Handle copy/paste
    const handleCopyPaste = (e) => {
      if (e.type !== "paste" && (e.ctrlKey || e.metaKey) && (e.key === "c" || e.key === "x")) {
        e.preventDefault()
        onViolation("copy_attempt")
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "v") {
        e.preventDefault()
        onViolation("paste_attempt")
      }
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange)
    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("visibilitychange", handleVisibilityChange)
    document.addEventListener("contextmenu", handleContextMenu)
    document.addEventListener("keydown", handleCopyPaste)

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange)
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      document.removeEventListener("contextmenu", handleContextMenu)
      document.removeEventListener("keydown", handleCopyPaste)
    }
  }, [onViolation])
}
