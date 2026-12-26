import { useEffect, useRef, useState } from "react";

import {
  Images,
  Loader2,
  AlertCircle,
  RefreshCw,
  CheckSquare,
  X,
} from "lucide-react";

import { useEventGallery } from
  "../../hooks/useEventGallery";

import type {
  EventPhoto,
} from "../../types/event.types";

import EventPhotoCard from "./EventPhotoCard";
import EventPhotoViewer from "./EventPhotoViewer";

interface ClientEventGalleryProps {
  eventId: string;
}

const ClientEventGallery = ({
  eventId,
}: ClientEventGalleryProps) => {
  const {
    photos,
    totalPhotos,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMore,
    retry,
  } = useEventGallery(eventId);

  const observerRef = useRef<HTMLDivElement | null>(null);

  const [selectionMode, setSelectionMode] =
    useState(false);

  const [selectedPhotos, setSelectedPhotos] =
    useState<Set<string>>(new Set());

    const [previewPhotoId, setPreviewPhotoId] =
    useState<string | null>(null);

  // Observe the bottom of the gallery

  const handlePreviewPhoto = (photo: EventPhoto) => {
    setPreviewPhotoId(photo._id);
  };
  
  const handleClosePreview = () => {
    setPreviewPhotoId(null);
  };
  
  const handleViewerSelect = (photoId: string) => {
    setSelectionMode(true);
    handleSelectPhoto(photoId);
  };

  useEffect(() => {
    const target = observerRef.current;

    if (
      !target ||
      loading ||
      loadingMore ||
      !hasMore ||
      error
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          loadMore();
        }
      },
      {
        root: null,
        rootMargin: "300px",
        threshold: 0,
      }
    );

    observer.observe(target);

    return () => {
      observer.disconnect();
    };
  }, [
    loading,
    loadingMore,
    hasMore,
    error,
    loadMore,
  ]);

  // Handle photo selection

  const handleSelectPhoto = (photoId: string) => {
    setSelectedPhotos((previous) => {
      const updated = new Set(previous);

      if (updated.has(photoId)) {
        updated.delete(photoId);
      } else {
        updated.add(photoId);
      }

      return updated;
    });
  };

  const handleSelectAll = () => {
    setSelectedPhotos(
      new Set(photos.map((photo) => photo._id))
    );
  };

  const handleCancelSelection = () => {
    setSelectionMode(false);
    setSelectedPhotos(new Set());
  };

  // Initial loading state

  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3
        sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      >
        {Array.from({ length: 15 }).map((_, index) => (
          <div
            key={index}
            className="aspect-square animate-pulse
              rounded-xl border border-white/5
              bg-white/5"
          />
        ))}
      </div>
    );
  }

  // Initial error state

  if (error && photos.length === 0) {
    return (
      <div className="flex min-h-80 flex-col
        items-center justify-center rounded-2xl
        border border-white/10 bg-[#101010] p-6"
      >
        <AlertCircle
          size={36}
          className="mb-4 text-red-400"
        />

        <h3 className="font-semibold">
          Unable to load gallery
        </h3>

        <p className="mt-2 text-sm text-gray-400">
          {error}
        </p>

        <button
          type="button"
          onClick={retry}
          className="mt-5 flex items-center gap-2
            rounded-lg bg-[#F3C86A] px-5 py-2.5
            text-sm font-medium text-black"
        >
          <RefreshCw size={16} />
          Try Again
        </button>
      </div>
    );
  }

  // Empty gallery

  if (photos.length === 0) {
    return (
      <div className="flex min-h-80 flex-col
        items-center justify-center rounded-2xl
        border border-white/10 bg-[#101010]
        p-6 text-center"
      >
        <div className="mb-5 rounded-full
          bg-[#F3C86A]/10 p-5"
        >
          <Images
            size={36}
            className="text-[#F3C86A]"
          />
        </div>

        <h3 className="text-xl font-semibold">
          No photographs yet
        </h3>

        <p className="mt-2 max-w-sm text-sm text-gray-400">
          Your photographs will appear here once your
          photographer uploads them.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Gallery toolbar */}

      <div className="flex flex-wrap items-center
        justify-between gap-4"
      >
        <div>
          <h2 className="font-heading text-xl font-semibold">
            Event Photographs
          </h2>

          <p className="mt-1 text-sm text-gray-400">
            Showing {photos.length.toLocaleString("en-IN")}
            {" "}of{" "}
            {totalPhotos.toLocaleString("en-IN")} photographs
          </p>
        </div>

        {selectionMode ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-[#F3C86A]">
              {selectedPhotos.size} selected
            </span>

            <button
              type="button"
              onClick={handleSelectAll}
              className="rounded-lg border border-white/10
                px-4 py-2 text-sm hover:border-[#F3C86A]/40"
            >
              Select Loaded
            </button>

            <button
              type="button"
              onClick={handleCancelSelection}
              className="flex items-center gap-2
                rounded-lg border border-white/10
                px-4 py-2 text-sm text-gray-400"
            >
              <X size={16} />
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setSelectionMode(true)}
            className="flex items-center gap-2
              rounded-lg border border-white/10
              px-4 py-2.5 text-sm
              hover:border-[#F3C86A]/40"
          >
            <CheckSquare size={17} />
            Select Photos
          </button>
        )}
      </div>

      {/* Photo grid */}

      <div className="grid grid-cols-2 gap-3
        sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      >
        {photos.map((photo) => (
          <EventPhotoCard
            key={photo._id}
            photo={photo}
            selected={selectedPhotos.has(photo._id)}
            selectionMode={selectionMode}
            onPreview={handlePreviewPhoto}            
            onSelect={handleSelectPhoto}
          />
        ))}
      </div>

      {/* Infinite scroll target */}

      {hasMore && (
        <div
          ref={observerRef}
          className="flex min-h-12 items-center
            justify-center"
        >
          {loadingMore && (
            <div className="flex items-center gap-3
              text-sm text-gray-400"
            >
              <Loader2
                size={20}
                className="animate-spin text-[#F3C86A]"
              />

              Loading more photographs...
            </div>
          )}

          {!loadingMore && !error && (
            <button
              type="button"
              onClick={loadMore}
              className="text-sm text-[#F3C86A]"
            >
              Load More
            </button>
          )}
        </div>
      )}

      {/* Pagination error */}

      {error && photos.length > 0 && (
        <div className="flex flex-col items-center
          gap-3 py-5"
        >
          <p className="text-sm text-red-400">
            {error}
          </p>

          <button
            type="button"
            onClick={retry}
            className="flex items-center gap-2
              text-sm text-[#F3C86A]"
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      )}

      {/* End of gallery */}

      {!hasMore && !error && (
        <p className="py-6 text-center text-sm text-gray-500">
          You have viewed all {photos.length} loaded photographs.
        </p>
      )}

      {/* Temporary photo preview */}

      {previewPhotoId && (
  <EventPhotoViewer
    eventId={eventId}
    photos={photos}
    currentPhotoId={previewPhotoId}
    totalPhotos={totalPhotos}
    hasMore={hasMore}
    loadingMore={loadingMore}
    paginationError={error}
    selectedPhotos={selectedPhotos}
    onPhotoChange={setPreviewPhotoId}
    onSelect={handleViewerSelect}
    onLoadMore={loadMore}
    onClose={handleClosePreview}
  />
)}
    </div>
  );
};

export default ClientEventGallery;