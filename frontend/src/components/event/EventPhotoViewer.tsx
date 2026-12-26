import {
    useCallback,
    useEffect,
    useRef,
    useState,
  } from "react";
  
  import { createPortal } from "react-dom";
  
  import {
    X,
    ChevronLeft,
    ChevronRight,
    ZoomIn,
    ZoomOut,
    Download,
    Loader2,
    CheckSquare,
    Square,
    ImageOff,
    RotateCcw,
  } from "lucide-react";
  
  import type { EventPhoto } from "../../types/event.types";
  
  import { useEventPhotoDownload } from
    "../../hooks/useEventPhotoDownload";
  
  interface EventPhotoViewerProps {
    eventId: string;
    photos: EventPhoto[];
    currentPhotoId: string;
    totalPhotos: number;
    hasMore: boolean;
    loadingMore: boolean;
    paginationError: string | null;
    selectedPhotos: Set<string>;
    onPhotoChange: (photoId: string) => void;
    onSelect: (photoId: string) => void;
    onLoadMore: () => void;
    onClose: () => void;
  }
  
  const MIN_ZOOM = 1;
  const MAX_ZOOM = 3;
  const ZOOM_STEP = 0.25;
  
  const EventPhotoViewer = ({
    eventId,
    photos,
    currentPhotoId,
    totalPhotos,
    hasMore,
    loadingMore,
    paginationError,
    selectedPhotos,
    onPhotoChange,
    onSelect,
    onLoadMore,
    onClose,
  }: EventPhotoViewerProps) => {
    const [zoom, setZoom] = useState(1);
  
    const [loadedPhotoId, setLoadedPhotoId] =
      useState<string | null>(null);
  
    const [failedPhotoId, setFailedPhotoId] =
      useState<string | null>(null);
  
    const [pendingNext, setPendingNext] = useState(false);
  
    const closeButtonRef =
      useRef<HTMLButtonElement | null>(null);
  
    const dialogRef =
      useRef<HTMLDivElement | null>(null);
  
    const imageContainerRef =
      useRef<HTMLDivElement | null>(null);
  
    const {
      downloadPhoto,
      downloading,
      downloadingPhotoId,
    } = useEventPhotoDownload(eventId);
  
    const currentIndex = photos.findIndex(
      (photo) => photo._id === currentPhotoId
    );
  
    const currentPhoto = photos[currentIndex];
  
    const isSelected = selectedPhotos.has(currentPhotoId);
  
    const imageLoading =
      loadedPhotoId !== currentPhotoId &&
      failedPhotoId !== currentPhotoId;
  
    const imageError =
      failedPhotoId === currentPhotoId;
  
    // Previous photograph
  
    const handlePrevious = useCallback(() => {
      setPendingNext(false);
  
      if (currentIndex <= 0) {
        return;
      }
  
      const previousPhoto = photos[currentIndex - 1];
  
      if (previousPhoto) {
        onPhotoChange(previousPhoto._id);
      }
    }, [currentIndex, photos, onPhotoChange]);
  
    // Next photograph
  
    const handleNext = useCallback(() => {
      const nextPhoto = photos[currentIndex + 1];
  
      if (nextPhoto) {
        setPendingNext(false);
        onPhotoChange(nextPhoto._id);
        return;
      }
  
      if (hasMore && !loadingMore) {
        setPendingNext(true);
        onLoadMore();
      }
    }, [
      currentIndex,
      photos,
      hasMore,
      loadingMore,
      onPhotoChange,
      onLoadMore,
    ]);
  
    // Navigate after loading the next batch
  
    useEffect(() => {
      if (!pendingNext) {
        return;
      }
  
      const nextPhoto = photos[currentIndex + 1];
  
      if (nextPhoto) {
        setPendingNext(false);
        onPhotoChange(nextPhoto._id);
        return;
      }
  
      if (paginationError || !hasMore) {
        setPendingNext(false);
      }
    }, [
      pendingNext,
      photos,
      currentIndex,
      hasMore,
      paginationError,
      onPhotoChange,
    ]);
  
    // Zoom controls
  
    const handleZoomIn = useCallback(() => {
      setZoom((previous) =>
        Math.min(MAX_ZOOM, previous + ZOOM_STEP)
      );
    }, []);
  
    const handleZoomOut = useCallback(() => {
      setZoom((previous) =>
        Math.max(MIN_ZOOM, previous - ZOOM_STEP)
      );
    }, []);
  
    const handleResetZoom = useCallback(() => {
      setZoom(1);
    }, []);
  
    // Reset zoom when changing photographs
  
    useEffect(() => {
      setZoom(1);
      setLoadedPhotoId(null);
      setFailedPhotoId(null);
  
      imageContainerRef.current?.scrollTo({
        top: 0,
        left: 0,
      });
    }, [currentPhotoId]);
  
    // Prevent background scrolling and restore focus
  
    useEffect(() => {
      const previousOverflow =
        document.body.style.overflow;
  
      const previousFocusedElement =
        document.activeElement;
  
      document.body.style.overflow = "hidden";
  
      closeButtonRef.current?.focus();
  
      return () => {
        document.body.style.overflow = previousOverflow;
  
        if (previousFocusedElement instanceof HTMLElement) {
          previousFocusedElement.focus();
        }
      };
    }, []);
  
    // Keyboard navigation
  
    useEffect(() => {
      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.ctrlKey || event.metaKey || event.altKey) {
          return;
        }
  
        switch (event.key) {
          case "Escape":
            event.preventDefault();
            onClose();
            break;
  
          case "ArrowLeft":
            event.preventDefault();
            handlePrevious();
            break;
  
          case "ArrowRight":
            event.preventDefault();
            handleNext();
            break;
  
          case "+":
          case "=":
            event.preventDefault();
            handleZoomIn();
            break;
  
          case "-":
            event.preventDefault();
            handleZoomOut();
            break;
  
          case "0":
            event.preventDefault();
            handleResetZoom();
            break;
  
          case "Tab": {
            const focusableElements =
              dialogRef.current?.querySelectorAll<HTMLElement>(
                'button:not([disabled]), [tabindex="0"]'
              );
  
            if (!focusableElements?.length) {
              return;
            }
  
            const first = focusableElements[0];
  
            const last =
              focusableElements[focusableElements.length - 1];
  
            if (
              event.shiftKey &&
              document.activeElement === first
            ) {
              event.preventDefault();
              last?.focus();
            } else if (
              !event.shiftKey &&
              document.activeElement === last
            ) {
              event.preventDefault();
              first?.focus();
            }
  
            break;
          }
        }
      };
  
      window.addEventListener("keydown", handleKeyDown);
  
      return () => {
        window.removeEventListener("keydown", handleKeyDown);
      };
    }, [
      onClose,
      handlePrevious,
      handleNext,
      handleZoomIn,
      handleZoomOut,
      handleResetZoom,
    ]);
  
    if (!currentPhoto) {
      return null;
    }
  
    return createPortal(
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Fullscreen photo viewer"
        className="fixed inset-0 z-[100] flex
          flex-col bg-[#080808] text-white"
      >
        {/* Top toolbar */}
  
        <div className="flex flex-wrap items-center
          justify-between gap-3 border-b
          border-white/10 px-4 py-4 sm:px-6"
        >
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm font-medium">
              {currentPhoto.originalFilename}
            </h3>
  
            <p className="mt-1 text-xs text-gray-400">
              {currentIndex + 1} of{" "}
              {totalPhotos.toLocaleString("en-IN")}
              {" "}photographs
            </p>
          </div>
  
          <div className="flex items-center gap-1 sm:gap-3">
  
            {/* Zoom out */}
  
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out (-)"
              disabled={zoom <= MIN_ZOOM}
              onClick={handleZoomOut}
              className="rounded-lg p-2 hover:bg-white/10
                disabled:opacity-30"
            >
              <ZoomOut size={20} />
            </button>
  
            <span className="min-w-12 text-center
              text-xs text-gray-400"
            >
              {Math.round(zoom * 100)}%
            </span>
  
            {/* Zoom in */}
  
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in (+)"
              disabled={zoom >= MAX_ZOOM}
              onClick={handleZoomIn}
              className="rounded-lg p-2 hover:bg-white/10
                disabled:opacity-30"
            >
              <ZoomIn size={20} />
            </button>
  
            {/* Reset zoom */}
  
            <button
              type="button"
              aria-label="Reset zoom"
              title="Reset zoom (0)"
              onClick={handleResetZoom}
              className="hidden rounded-lg p-2
                hover:bg-white/10 sm:block"
            >
              <RotateCcw size={18} />
            </button>
  
            <div className="mx-1 h-6 w-px bg-white/10" />
  
            {/* Download */}
  
            <button
              type="button"
              aria-label="Download original photograph"
              title="Download original"
              disabled={downloading}
              onClick={() => void downloadPhoto(currentPhoto)}
              className="rounded-lg p-2 text-[#F3C86A]
                hover:bg-[#F3C86A]/10
                disabled:opacity-40"
            >
              {downloadingPhotoId === currentPhoto._id ? (
                <Loader2 size={21} className="animate-spin" />
              ) : (
                <Download size={21} />
              )}
            </button>
  
            {/* Close */}
  
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close viewer"
              title="Close (Esc)"
              onClick={onClose}
              className="rounded-lg p-2 hover:bg-white/10"
            >
              <X size={24} />
            </button>
          </div>
        </div>
  
        {/* Main photograph area */}
  
        <div className="relative min-h-0 flex-1">
  
          <div
            ref={imageContainerRef}
            className="absolute inset-0 overflow-auto"
          >
            <div
              className="flex items-center justify-center p-4"
              style={{
                width: `${zoom * 100}%`,
                height: `${zoom * 100}%`,
              }}
            >
              {imageError || !currentPhoto.imageUrl ? (
                <div className="flex flex-col items-center
                  gap-3 text-gray-500"
                >
                  <ImageOff size={48} />
  
                  <p className="text-sm">
                    Photograph unavailable
                  </p>
                </div>
              ) : (
                <img
                  key={currentPhoto._id}
                  src={currentPhoto.imageUrl}
                  alt={currentPhoto.originalFilename}
                  draggable={false}
                  onLoad={() =>
                    setLoadedPhotoId(currentPhoto._id)
                  }
                  onError={() =>
                    setFailedPhotoId(currentPhoto._id)
                  }
                  className="h-full w-full select-none
                    object-contain"
                />
              )}
            </div>
          </div>
  
          {/* Image loading indicator */}
  
          {imageLoading && currentPhoto.imageUrl && (
            <div className="pointer-events-none absolute
              inset-0 flex items-center justify-center"
            >
              <Loader2
                size={36}
                className="animate-spin text-[#F3C86A]"
              />
            </div>
          )}
  
          {/* Previous photograph */}
  
          <button
            type="button"
            aria-label="Previous photograph"
            disabled={currentIndex <= 0}
            onClick={handlePrevious}
            className="absolute left-3 top-1/2
              -translate-y-1/2 rounded-full
              bg-black/60 p-3 transition-colors
              hover:bg-black/90 disabled:opacity-20
              sm:left-6"
          >
            <ChevronLeft size={28} />
          </button>
  
          {/* Next photograph */}
  
          <button
            type="button"
            aria-label="Next photograph"
            disabled={
              currentIndex >= photos.length - 1 &&
              (!hasMore || loadingMore)
            }
            onClick={handleNext}
            className="absolute right-3 top-1/2
              -translate-y-1/2 rounded-full
              bg-black/60 p-3 transition-colors
              hover:bg-black/90 disabled:opacity-20
              sm:right-6"
          >
            {pendingNext && loadingMore ? (
              <Loader2
                size={28}
                className="animate-spin"
              />
            ) : (
              <ChevronRight size={28} />
            )}
          </button>
  
          {paginationError &&
            currentIndex === photos.length - 1 && (
              <div
                role="alert"
                className="absolute bottom-4 left-1/2
                  -translate-x-1/2 rounded-lg
                  bg-black/80 px-4 py-3 text-center
                  text-sm text-red-400"
              >
                Unable to load more photographs.
                Press Next to retry.
              </div>
            )}
        </div>
  
        {/* Bottom toolbar */}
  
        <div className="flex items-center justify-between
          gap-4 border-t border-white/10 px-4 py-4
          sm:px-6"
        >
          <button
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(currentPhoto._id)}
            className={`flex items-center gap-2
              rounded-lg px-3 py-2 text-sm
              transition-colors
              ${
                isSelected
                  ? "bg-[#F3C86A]/10 text-[#F3C86A]"
                  : "text-gray-400 hover:bg-white/5"
              }`}
          >
            {isSelected ? (
              <CheckSquare size={19} />
            ) : (
              <Square size={19} />
            )}
  
            {isSelected
              ? "Photograph selected"
              : "Select photograph"}
          </button>
  
          <span className="hidden text-xs
            text-gray-500 md:block"
          >
            ← → Navigate · + / - Zoom · Esc Close
          </span>
  
          <span className="text-xs text-gray-400">
            {selectedPhotos.size} selected
          </span>
        </div>
      </div>,
      document.body
    );
  };
  
  export default EventPhotoViewer;