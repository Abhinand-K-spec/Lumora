import { useState } from "react";
import {
  ImageOff,
  Maximize2,
  Check,
} from "lucide-react";

import type {
  EventPhoto,
} from "../../types/event.types";

interface EventPhotoCardProps {
  photo: EventPhoto;
  selected: boolean;
  selectionMode: boolean;
  onPreview: (photo: EventPhoto) => void;
  onSelect: (photoId: string) => void;
}

const EventPhotoCard = ({
  photo,
  selected,
  selectionMode,
  onPreview,
  onSelect,
}: EventPhotoCardProps) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const handleClick = () => {
    if (selectionMode) {
      onSelect(photo._id);
      return;
    }

    onPreview(photo);
  };

  return (
    <div
      className={`group relative aspect-square
        overflow-hidden rounded-xl border
        bg-[#101010] transition-all
        ${
          selected
            ? "border-[#F3C86A] ring-2 ring-[#F3C86A]"
            : "border-white/10"
        }`}
    >
      <button
        type="button"
        onClick={handleClick}
        aria-label={
          selectionMode
            ? `Select ${photo.originalFilename}`
            : `Preview ${photo.originalFilename}`
        }
        aria-pressed={selectionMode ? selected : undefined}
        className="relative h-full w-full"
      >
        {!imageLoaded &&
          !imageError &&
          photo.imageUrl && (
            <div className="absolute inset-0
              animate-pulse bg-white/5"
            />
          )}

        {imageError || !photo.imageUrl ? (
          <div className="flex h-full w-full
            flex-col items-center justify-center
            gap-2 text-gray-500"
          >
            <ImageOff size={28} />

            <span className="text-xs">
              Image unavailable
            </span>
          </div>
        ) : (
          <img
            src={photo.imageUrl}
            alt={photo.originalFilename}
            loading="lazy"
            decoding="async"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageError(true)}
            className={`h-full w-full object-cover
              transition-all duration-300
              group-hover:scale-105
              ${imageLoaded ? "opacity-100" : "opacity-0"}`}
          />
        )}

        {!selectionMode && (
          <div className="absolute inset-0 flex
            items-center justify-center bg-black/30
            opacity-0 transition-opacity
            group-hover:opacity-100
            group-focus-within:opacity-100"
          >
            <Maximize2 size={24} className="text-white" />
          </div>
        )}
      </button>

      {selectionMode && (
        <div
          className={`pointer-events-none absolute
            left-3 top-3 flex h-6 w-6 items-center
            justify-center rounded-md border
            ${
              selected
                ? "border-[#F3C86A] bg-[#F3C86A] text-black"
                : "border-white/70 bg-black/40"
            }`}
        >
          {selected && <Check size={16} />}
        </div>
      )}
    </div>
  );
};

export default EventPhotoCard;