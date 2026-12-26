
import { useState } from "react";
import {
  Camera,
  ScanFace,
  RotateCcw,
  LoaderCircle,
  AlertCircle,
  Sparkles,
  X,
} from "lucide-react";

import { useCamera } from "./useCamera";

interface GuestSelfieCameraProps {
  selfiePreview: string;
  searchingPhotos: boolean;
  onCapture: (file: File) => void;
  onRetake: () => void;
  onSearch: () => void;
}

export default function GuestSelfieCamera({
  selfiePreview,
  searchingPhotos,
  onCapture,
  onRetake,
  onSearch,
}: GuestSelfieCameraProps) {
  const {
    videoRef,
    isCameraActive,
    isStarting,
    isReady,
    error,
    startCamera,
    stopCamera,
    captureSelfie,
  } = useCamera();

  const [isCapturing, setIsCapturing] = useState(false);

  const handleCapture = async () => {
    if (isCapturing || !isReady) return;

    try {
      setIsCapturing(true);

      const file = await captureSelfie();

      if (file) {
        onCapture(file);
      }
    } finally {
      setIsCapturing(false);
    }
  };

  const handleRetake = async () => {
    onRetake();
    await startCamera();
  };

  const showVideo =
    !selfiePreview && (isCameraActive || isStarting);

  return (
    <div className="space-y-4">
      {/* Instructions */}
      <div className="space-y-1 text-center">
        <h4 className="text-sm font-semibold text-white">
          {selfiePreview
            ? "Review Your Selfie"
            : "Position Your Face"}
        </h4>

        <p className="text-xs leading-relaxed text-text-secondary">
          {selfiePreview
            ? "Make sure your face is clearly visible."
            : "Look directly at the camera in good lighting."}
        </p>
      </div>

      {/* Camera Preview */}
      <div className="relative mx-auto aspect-[4/5] w-full max-w-sm overflow-hidden rounded-2xl border border-white/[0.08] bg-[#070708]">

        {/* Keep video mounted for useCamera */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Live selfie camera"
          className={`absolute inset-0 h-full w-full object-cover ${
            showVideo ? "opacity-100" : "opacity-0"
          }`}
          style={{ transform: "scaleX(-1)" }}
        />

        {/* Captured Selfie */}
        {selfiePreview && (
          <img
            src={selfiePreview}
            alt="Captured selfie"
            className="absolute inset-0 h-full w-full object-contain"
            style={{ transform: "scaleX(-1)" }}
          />
        )}

        {/* Camera Inactive State */}
        {!selfiePreview &&
          !isCameraActive &&
          !isStarting && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full border border-primary/20 bg-primary/10">
                <ScanFace
                  size={38}
                  className="text-primary"
                />
              </div>

              <div className="space-y-1">
                <p className="text-sm font-medium text-white">
                  Camera is off
                </p>

                <p className="text-xs text-text-secondary">
                  Enable your camera to capture a selfie.
                </p>
              </div>
            </div>
          )}

        {/* Camera Loading */}
        {isStarting && !selfiePreview && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70">
            <LoaderCircle
              size={28}
              className="animate-spin text-primary"
            />

            <p className="text-xs text-white">
              Starting camera...
            </p>
          </div>
        )}

        {/* Face Positioning Overlay */}
        {isCameraActive &&
          !isStarting &&
          !selfiePreview && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-[65%] w-[62%] rounded-[50%] border-2 border-dashed border-primary/80 shadow-[0_0_0_999px_rgba(0,0,0,0.25)]" />

              <div className="absolute bottom-5 rounded-full bg-black/70 px-4 py-2">
                <p className="text-[10px] font-medium text-white">
                  Align your face inside the frame
                </p>
              </div>
            </div>
          )}

        {/* Close Camera */}
        {(isCameraActive || isStarting) &&
          !selfiePreview && (
            <button
              type="button"
              onClick={stopCamera}
              aria-label="Stop camera"
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-black/90 cursor-pointer"
            >
              <X size={16} />
            </button>
          )}
      </div>

      {/* Camera Error */}
      {error && !selfiePreview && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3"
        >
          <AlertCircle
            size={16}
            className="mt-0.5 shrink-0 text-red-400"
          />

          <p className="text-xs leading-relaxed text-red-300">
            {error}
          </p>
        </div>
      )}

      {/* Camera Actions */}
      <div className="flex flex-wrap items-center justify-center gap-3">

        {/* Open Camera */}
        {!selfiePreview &&
          !isCameraActive &&
          !isStarting && (
            <button
              type="button"
              onClick={() => void startCamera()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F3C86A] px-5 py-3 text-xs font-bold text-[#14110B] transition hover:brightness-105 cursor-pointer"
            >
              <Camera size={16} />
              {error ? "Try Again" : "Open Camera"}
            </button>
          )}

        {/* Capture Button */}
        {isCameraActive &&
          !isStarting &&
          !selfiePreview && (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                disabled={!isReady || isCapturing}
                onClick={() => void handleCapture()}
                aria-label="Capture selfie"
                className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-primary p-1 transition hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <span className="flex h-full w-full items-center justify-center rounded-full bg-[#F3C86A] text-[#14110B]">
                  {isCapturing ? (
                    <LoaderCircle
                      size={22}
                      className="animate-spin"
                    />
                  ) : (
                    <Camera size={23} />
                  )}
                </span>
              </button>

              <span className="text-xs text-text-secondary">
                Capture Selfie
              </span>
            </div>
          )}

        {/* Retake and Search */}
        {selfiePreview && (
          <>
            <button
              type="button"
              disabled={searchingPhotos}
              onClick={() => void handleRetake()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-[#111113] px-4 py-3 text-xs font-medium text-white transition hover:border-primary/40 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <RotateCcw
                size={14}
                className="text-primary"
              />
              Retake
            </button>

            <button
              type="button"
              disabled={searchingPhotos}
              onClick={onSearch}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F3C86A] px-5 py-3 text-xs font-bold text-[#14110B] transition hover:brightness-105 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {searchingPhotos ? (
                <LoaderCircle
                  size={15}
                  className="animate-spin"
                />
              ) : (
                <Sparkles size={15} />
              )}

              {searchingPhotos
                ? "Searching..."
                : "Find My Photos"}
            </button>
          </>
        )}
      </div>

      {/* Privacy Notice */}
      <p className="mx-auto max-w-xs text-center text-[10px] leading-relaxed text-text-secondary/70">
        Your selfie will be processed using AI to find
        matching photographs from this event.
      </p>
    </div>
  );
}
