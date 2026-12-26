import { useCallback, useEffect, useRef, useState } from "react";

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestIdRef = useRef(0);

  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const releaseStream = useCallback(() => {
    requestIdRef.current += 1;

    streamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    releaseStream();

    setIsCameraActive(false);
    setIsStarting(false);
    setIsReady(false);
  }, [releaseStream]);

  const startCamera = useCallback(async (): Promise<void> => {
    stopCamera();
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        "Camera access is unavailable. Please use a supported browser over HTTPS."
      );
      return;
    }

    const requestId = ++requestIdRef.current;

    try {
      setIsStarting(true);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "user" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      // The modal may have closed while permission was pending.
      if (requestId !== requestIdRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;

      const video = videoRef.current;

      if (!video) {
        throw new Error("Camera preview is unavailable.");
      }

      video.srcObject = stream;

      setIsCameraActive(true);

      await video.play();

      if (requestId !== requestIdRef.current) return;

      setIsReady(true);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      stopCamera();

      if (err instanceof DOMException) {
        switch (err.name) {
          case "NotAllowedError":
            setError(
              "Camera permission denied. Please allow camera access."
            );
            break;

          case "NotFoundError":
            setError("No camera was found on this device.");
            break;

          case "NotReadableError":
            setError(
              "Your camera may be in use by another application."
            );
            break;

          case "OverconstrainedError":
            setError(
              "Your camera does not support the requested settings."
            );
            break;

          default:
            setError("Unable to access your camera.");
        }
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to start the camera."
        );
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsStarting(false);
      }
    }
  }, [stopCamera]);

  const captureSelfie = useCallback(async (): Promise<File | null> => {
    const video = videoRef.current;

    if (
      !streamRef.current ||
      !video ||
      video.readyState < 2 ||
      !video.videoWidth ||
      !video.videoHeight
    ) {
      setError("Camera is not ready. Please try again.");
      return null;
    }

    const requestId = requestIdRef.current;

    try {
      const canvas = document.createElement("canvas");

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Unable to initialize image capture.");
      }

      context.drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
      );

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(new Error("Unable to capture selfie."));
            }
          },
          "image/jpeg",
          0.92
        );
      });

      if (requestId !== requestIdRef.current) return null;

      const file = new File(
        [blob],
        `guest-selfie-${Date.now()}.jpg`,
        {
          type: "image/jpeg",
          lastModified: Date.now(),
        }
      );

      stopCamera();
      setError(null);

      return file;
    } catch (err) {
      if (requestId !== requestIdRef.current) return null;

      setError(
        err instanceof Error
          ? err.message
          : "Failed to capture selfie."
      );

      return null;
    }
  }, [stopCamera]);

  useEffect(() => {
    return () => {
      releaseStream();
    };
  }, [releaseStream]);

  return {
    videoRef,
    isCameraActive,
    isStarting,
    isReady,
    error,
    startCamera,
    stopCamera,
    captureSelfie,
  };
}