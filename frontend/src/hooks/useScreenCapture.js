"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import html2canvas from "html2canvas";

export const useScreenCapture = (attemptId) => {
  const socketRef = useRef(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    socketRef.current = io(
      process.env.REACT_APP_WEBSOCKET_URL || "ws://localhost:3001"
    );

    socketRef.current.emit("student-join", { attemptId });

    const captureAndSendScreen = async () => {
      try {
        const canvas = await html2canvas(document.documentElement);
        const screenshot = canvas.toDataURL("image/jpeg", 0.5);
        socketRef.current.emit("screen-update", { attemptId, screenshot });
      } catch (err) {
        // Handle error silently
      }
    };

    // Send screenshots every 5 seconds
    intervalRef.current = setInterval(captureAndSendScreen, 5000);

    return () => {
      clearInterval(intervalRef.current);
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [attemptId]);

  return socketRef.current;
};
