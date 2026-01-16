"use client";

import { useEffect, useRef, useState } from "react";

export const useScreenRecording = (attemptId, onRecordingError) => {
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const [recordingActive, setRecordingActive] = useState(false);

  useEffect(() => {
    const startScreenRecording = async () => {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { mediaSource: "screen", cursor: "always" },
        });

        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        chunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, { type: "video/webm" });
          await uploadRecording(blob);
          setRecordingActive(false);
        };

        mediaRecorder.onerror = () => {
          onRecordingError("Recording error");
          setRecordingActive(false);
        };

        mediaRecorder.start();
        setRecordingActive(true);

        // Handle stream ending
        stream.getTracks().forEach((track) => {
          track.onended = () => {
            onRecordingError("Screen recording stopped by user");
            mediaRecorder.stop();
          };
        });
      } catch (err) {
        onRecordingError(`Recording failed: ${err.message}`);
        setRecordingActive(false);
      }
    };

    startScreenRecording();

    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    };
  }, [attemptId, onRecordingError]);

  const uploadRecording = async (blob) => {
    try {
      const formData = new FormData();
      formData.append("recording", blob);
      formData.append("attemptId", attemptId);

      const token = localStorage.getItem("token");
      await fetch(`${process.env.REACT_APP_API_URL || "http://localhost:3001"}/student/recording`, {
        method: "POST",
        body: formData,
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      // Handle upload failure silently
    }
  };

  return { recordingActive };
};
