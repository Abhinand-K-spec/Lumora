import { useRef, useState } from "react";
import type { DragEvent, ChangeEvent } from "react";
import { CloudUpload, Images } from "lucide-react";

interface EventPhotoDropzoneProps {
  onAddPhotos: (files: File[] | FileList) => void;
  disabled?: boolean;
}

export default function EventPhotoDropzone({
  onAddPhotos,
  disabled = false,
}: EventPhotoDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const dragCounterRef = useRef(0);

  const [isDragging, setIsDragging] = useState(false);

  const handleDragEnter = (
    event: DragEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    event.stopPropagation();

    if (disabled) return;

    dragCounterRef.current++;

    if (event.dataTransfer.types.includes("Files")) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (
    event: DragEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    event.stopPropagation();

    dragCounterRef.current = Math.max(
      0,
      dragCounterRef.current - 1
    );

    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (
    event: DragEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    event.stopPropagation();

    event.dataTransfer.dropEffect = disabled
      ? "none"
      : "copy";
  };

  const handleDrop = (
    event: DragEvent<HTMLDivElement>
  ) => {
    event.preventDefault();
    event.stopPropagation();

    dragCounterRef.current = 0;

    setIsDragging(false);

    if (disabled) return;

    const files = Array.from(
      event.dataTransfer.files
    );

    if (files.length > 0) {
      onAddPhotos(files);
    }
  };

  const handleFileChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    if (!disabled && event.target.files) {
      onAddPhotos(event.target.files);
    }

    event.target.value = "";
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`
        relative flex flex-col items-center
        justify-center gap-4 rounded-2xl
        border border-dashed px-6 py-10
        text-center transition-colors
        ${
          disabled
            ? "border-white/10 bg-[#070708] opacity-50"
            : isDragging
              ? "border-primary bg-primary/10"
              : "border-white/15 bg-[#070708] hover:border-primary/40"
        }
      `}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled}
        onChange={handleFileChange}
        className="hidden"
        aria-label="Select event photos"
      />

      <div
        className={`
          flex h-14 w-14 items-center
          justify-center rounded-2xl
          border transition-colors
          ${
            isDragging && !disabled
              ? "border-primary/30 bg-primary/20"
              : "border-primary/15 bg-primary/10"
          }
        `}
      >
        <CloudUpload
          size={26}
          className="text-primary"
        />
      </div>

      <div className="space-y-1.5">
        <h3 className="font-heading text-base text-white">
          {isDragging && !disabled
            ? "Drop your photos here"
            : "Drag and drop your event photos"}
        </h3>

        <p className="text-xs text-text-secondary">
          Or browse photos from your device
        </p>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className="
          inline-flex items-center justify-center
          gap-2 rounded-xl bg-primary px-5 py-2.5
          text-xs font-bold text-black
          hover:bg-primary/90 transition
          cursor-pointer disabled:cursor-not-allowed
          disabled:opacity-50
        "
      >
        <Images size={15} />
        Select Photos
      </button>

      <div className="space-y-1">
        <p className="text-[11px] text-text-secondary">
          JPEG, PNG and WEBP supported
        </p>

        <p className="text-[11px] text-text-secondary/70">
          Original image quality preserved
        </p>
      </div>
    </div>
  );
}