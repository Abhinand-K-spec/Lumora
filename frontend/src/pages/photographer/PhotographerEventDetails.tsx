import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  MapPin,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Save,
  ExternalLink,
  Layers,
  QrCode,
  Download,
  Copy,
  Images,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import EventPhotoDropzone from "../../components/event/upload/eventPhotoDropZone";
import { useEventPhotoUpload } from "../../hooks/useEventPhotoUpload";
import eventService from "../../services/eventService";
import type {
  EventItem,
  EventPhoto,
  EventStatus,
} from "../../types/event.types";
import { getErrorMessage } from "../../utils/errorUtils";

const STATUS_STYLES: Record<
  EventStatus,
  { label: string; className: string; dot: string }
> = {
  UPCOMING: {
    label: "Upcoming",
    className: "border-[#F2C94C]/30 bg-[#F2C94C]/10 text-[#F2C94C]",
    dot: "bg-[#F2C94C]",
  },
  ONGOING: {
    label: "Ongoing",
    className: "border-sky-500/30 bg-sky-500/10 text-sky-400",
    dot: "bg-sky-400",
  },
  COMPLETED: {
    label: "Completed",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    dot: "bg-emerald-400",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "border-red-500/30 bg-red-500/10 text-red-400",
    dot: "bg-red-400",
  },
};

const formatDate = (dateStr?: string) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export default function PhotographerEventDetails() {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<EventStatus>("UPCOMING");

  const [qrUrl, setQrUrl] = useState("");
  const [qrLoading, setQrLoading] = useState(false);

  const [serverPhotos, setServerPhotos] = useState<EventPhoto[]>([]);
  const [photosLoading, setPhotosLoading] = useState(false);

  const {
    photos: localQueue,
    stats,
    isUploading,
    isRetrying,
    error: uploadError,
    addPhotos,
    startUpload,
    retryFailed,
    cancelUpload,
    removePhoto,
    clearCompleted,
  } = useEventPhotoUpload(eventId ?? "");

  useEffect(() => {
    return () => {
      if (qrUrl) {
        URL.revokeObjectURL(qrUrl);
      }
    };
  }, [qrUrl]);

  const fetchEvent = useCallback(async () => {
    if (!eventId) return;
    try {
      setLoading(true);
      const res = await eventService.getEventById(eventId);
      const loaded = res.data.data.event;
      setEvent(loaded);
      setName(loaded.name);
      setDescription(loaded.description ?? "");
      setStatus(loaded.status);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to load event details."));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  const fetchPhotos = useCallback(
    async (silent = false) => {
      if (!eventId) return;
      try {
        if (!silent) setPhotosLoading(true);
        const res = await eventService.getEventPhotos(eventId);
        setServerPhotos(res.data.data.photos ?? []);
      } catch (err) {
        if (!silent) {
          toast.error(getErrorMessage(err, "Failed to load event photos."));
        }
      } finally {
        if (!silent) setPhotosLoading(false);
      }
    },
    [eventId]
  );

  useEffect(() => {
    void fetchEvent();
    void fetchPhotos();
  }, [fetchEvent, fetchPhotos]);

  const hasActiveIndexing = useMemo(
    () =>
      serverPhotos.some(
        (p) =>
          p.uploadStatus === "UPLOADED" &&
          (p.processingStatus === "PENDING" ||
            p.processingStatus === "PROCESSING")
      ),
    [serverPhotos]
  );

  const photoAnalytics = useMemo(() => {
    let uploaded = 0;
    let indexed = 0;
    let processing = 0;
    let failed = 0;
    let totalFaces = 0;

    for (const photo of serverPhotos) {
      if (photo.uploadStatus === "UPLOADED") {
        uploaded += 1;
      }
      if (photo.processingStatus === "INDEXED") {
        indexed += 1;
        totalFaces += photo.faceCount ?? 0;
      } else if (
        photo.processingStatus === "PENDING" ||
        photo.processingStatus === "PROCESSING"
      ) {
        if (photo.uploadStatus === "UPLOADED") {
          processing += 1;
        }
      } else if (photo.processingStatus === "FAILED") {
        failed += 1;
      }
    }

    return {
      uploaded,
      indexed,
      processing,
      failed,
      totalFaces,
    };
  }, [serverPhotos]);

  useEffect(() => {
    if (!hasActiveIndexing) return;
    const timer = window.setInterval(() => {
      void fetchPhotos(true);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [hasActiveIndexing, fetchPhotos]);

  const handleStartUpload = async () => {
    const result = await startUpload();
    if (!result) return;
    await fetchPhotos(true);
    if (result.failed === 0) {
      toast.success(
        `Uploaded ${result.successful} photo${result.successful === 1 ? "" : "s"}. Face indexing started.`
      );
    } else {
      toast.warning(
        `Uploaded ${result.successful} of ${result.totalFiles} photos (${result.failed} failed).`
      );
    }
  };

  const handleRetryFailed = async () => {
    const result = await retryFailed();
    if (!result) return;
    await fetchPhotos(true);
    if (result.failed === 0) {
      toast.success("All failed uploads recovered successfully.");
    } else {
      toast.warning(
        `Recovered ${result.successful} photos; ${result.failed} still failed.`
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventId || saving) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Event name is required.");
      return;
    }

    try {
      setSaving(true);
      const res = await eventService.updateEvent(eventId, {
        name: trimmedName,
        description: description.trim(),
        status,
      });
      const updated = res.data.data.updatedEvent;
      setEvent(updated);
      setName(updated.name);
      setDescription(updated.description ?? "");
      setStatus(updated.status);
      toast.success("Event updated successfully.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to update event."));
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateQr = async () => {
    if (!eventId || qrLoading) return;
    try {
      setQrLoading(true);
      const response = await eventService.getEventQR(eventId);
      const url = URL.createObjectURL(response.data);
      setQrUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return url;
      });
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to generate event QR code."));
    } finally {
      setQrLoading(false);
    }
  };

  const handleCopyEventLink = async () => {
    if (!event) return;
    const shareUrl = `${window.location.origin}/events/${event.publicId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Event link copied to clipboard.");
    } catch {
      toast.error("Failed to copy link.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[#070708]">
        <LoaderCircle className="animate-spin text-primary" size={28} />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-4 bg-[#070708] p-6 text-center">
        <AlertCircle className="text-red-400" size={32} />
        <h2 className="font-heading text-xl text-white">Event Not Found</h2>
        <button
          onClick={() => navigate("/photographer/events")}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] px-4 py-2 text-xs text-text-secondary hover:text-white cursor-pointer"
        >
          <ArrowLeft size={14} />
          Back to Events
        </button>
      </div>
    );
  }

  const badge = STATUS_STYLES[event.status];

  return (
    <div className="min-h-full bg-[#070708] text-text px-4 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={() => navigate("/photographer/events")}
            className="inline-flex items-center gap-2 text-xs text-text-secondary hover:text-white transition self-start cursor-pointer"
          >
            <ArrowLeft size={14} />
            Back to Events
          </button>

          <button
            onClick={() => navigate(`/photographer/booking/${event.bookingId}`)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#101010] px-3.5 py-2 text-xs font-medium text-text-secondary hover:border-primary/30 hover:text-white transition self-start sm:self-auto cursor-pointer"
          >
            <ExternalLink size={13} className="text-primary" />
            View Related Booking
          </button>
        </div>

        {/* Header Card */}
        <section className="rounded-2xl border border-white/[0.07] bg-[#101010] p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                Event Overview
              </span>
              <h1 className="font-heading text-2xl sm:text-3xl text-white mt-1">
                {event.name}
              </h1>
              {event.description && (
                <p className="text-xs sm:text-sm text-text-secondary mt-2 max-w-2xl leading-relaxed">
                  {event.description}
                </p>
              )}
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${badge.className}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
              {badge.label}
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Programs Schedule & Event Photos */}
          <div className="lg:col-span-7 space-y-6">
            {/* Programs Schedule */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#101010] p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                    Schedule
                  </span>
                  <h2 className="font-heading text-lg text-white mt-0.5">
                    Event Programs ({event.programs.length})
                  </h2>
                </div>
                <Layers size={18} className="text-primary/70" />
              </div>

              <div className="space-y-3">
                {event.programs.map((program, idx) => (
                  <div
                    key={`${program.name}-${idx}`}
                    className="rounded-xl border border-white/[0.06] bg-[#070708] p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-white">
                        {program.name}
                      </h3>
                      <span className="inline-flex items-center gap-1.5 text-xs text-primary">
                        <CalendarDays size={13} />
                        {formatDate(program.date)}
                      </span>
                    </div>

                    {program.location && (
                      <div className="flex items-center justify-between gap-2 text-xs text-text-secondary">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin
                            size={13}
                            className="text-text-secondary/70 shrink-0"
                          />
                          {program.location}
                        </span>

                        {program.coordinates &&
                          program.coordinates.length === 2 && (
                            <a
                              href={`https://www.google.com/maps?q=${program.coordinates[1]},${program.coordinates[0]}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline shrink-0"
                            >
                              Map <ExternalLink size={11} />
                            </a>
                          )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Event Photos & AI Face Indexing */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#101010] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                    Gallery & AI Indexing
                  </span>
                  <h2 className="font-heading text-lg text-white mt-0.5">
                    Event Photos ({serverPhotos.length})
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => void fetchPhotos()}
                  disabled={photosLoading || isUploading || isRetrying}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#070708] px-3 py-2 text-xs text-text-secondary hover:text-white transition cursor-pointer disabled:opacity-50 self-start sm:self-auto"
                >
                  <RefreshCw
                    size={13}
                    className={photosLoading ? "animate-spin" : ""}
                  />
                  Refresh
                </button>
              </div>

              <EventPhotoDropzone
                onAddPhotos={addPhotos}
                disabled={isUploading || isRetrying}
              />

              {uploadError && (
                <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                  {uploadError}
                </p>
              )}

              {/* Local Upload Queue */}
              {localQueue.length > 0 && (
                <div className="rounded-xl border border-white/[0.08] bg-[#070708] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-white font-medium">
                      Upload Queue ({stats.completed}/{stats.total} completed
                      {stats.failed > 0 ? `, ${stats.failed} failed` : ""})
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {stats.queued > 0 && !isUploading && !isRetrying && (
                        <button
                          type="button"
                          onClick={() => void handleStartUpload()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-black hover:bg-primary/90 transition cursor-pointer"
                        >
                          <Upload size={12} />
                          Start Upload ({stats.queued})
                        </button>
                      )}

                      {(isUploading || isRetrying) && (
                        <button
                          type="button"
                          onClick={cancelUpload}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 transition cursor-pointer"
                        >
                          <X size={12} />
                          Cancel
                        </button>
                      )}

                      {stats.retryable > 0 && !isUploading && !isRetrying && (
                        <button
                          type="button"
                          onClick={() => void handleRetryFailed()}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 transition cursor-pointer"
                        >
                          <RotateCcw size={12} />
                          Retry Failed ({stats.retryable})
                        </button>
                      )}

                      {stats.completed > 0 && !isUploading && !isRetrying && (
                        <button
                          type="button"
                          onClick={clearCompleted}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-[11px] text-text-secondary hover:text-white transition cursor-pointer"
                        >
                          Clear Completed
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Overall Progress Bar */}
                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                      <div
                        className="h-full bg-primary transition-all duration-200"
                        style={{ width: `${stats.overallProgress}%` }}
                      />
                    </div>
                    <p className="text-right text-[10px] text-text-secondary">
                      {stats.overallProgress}%
                    </p>
                  </div>

                  <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                    {localQueue.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-[#101010] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-white">
                            {item.file.name}
                          </p>
                          <p className="text-[10px] text-text-secondary">
                            {item.status === "FAILED"
                              ? item.error || "Upload failed"
                              : `${item.status} • ${item.progress}%`}
                          </p>
                        </div>

                        {!isUploading && !isRetrying && (
                          <button
                            type="button"
                            onClick={() => removePhoto(item.id)}
                            aria-label={`Remove ${item.file.name}`}
                            className="text-text-secondary hover:text-red-400 transition cursor-pointer shrink-0"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Photo & Indexing Analytics */}
              {photosLoading && serverPhotos.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <LoaderCircle
                    className="animate-spin text-primary"
                    size={22}
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="rounded-xl border border-white/[0.06] bg-[#070708] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-text-secondary">
                        Uploaded
                      </p>
                      <p className="font-heading text-xl text-white mt-1">
                        {photoAnalytics.uploaded}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-emerald-300/80">
                        Indexed
                      </p>
                      <p className="font-heading text-xl text-emerald-300 mt-1">
                        {photoAnalytics.indexed}
                      </p>
                    </div>
                    <div className="rounded-xl border border-sky-500/20 bg-sky-500/[0.05] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-sky-300/80">
                        Indexing
                      </p>
                      <p className="font-heading text-xl text-sky-300 mt-1">
                        {photoAnalytics.processing}
                      </p>
                    </div>
                    <div className="rounded-xl border border-red-500/20 bg-red-500/[0.05] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-red-300/80">
                        Failed
                      </p>
                      <p className="font-heading text-xl text-red-300 mt-1">
                        {photoAnalytics.failed}
                      </p>
                    </div>
                    <div className="col-span-2 sm:col-span-1 rounded-xl border border-primary/20 bg-primary/[0.05] p-3.5">
                      <p className="text-[10px] uppercase tracking-wider text-primary/80">
                        Faces
                      </p>
                      <p className="font-heading text-xl text-primary mt-1">
                        {photoAnalytics.totalFaces}
                      </p>
                    </div>
                  </div>

                  {serverPhotos.length === 0 && (
                    <div className="rounded-xl border border-dashed border-white/10 bg-[#070708] p-5 text-center space-y-1">
                      <Images size={20} className="mx-auto text-primary/70" />
                      <p className="text-xs font-medium text-white">
                        No Event Photos Uploaded Yet
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        Upload high-resolution photos above to begin AI face
                        indexing.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Update Event & QR Code */}
          <div className="lg:col-span-5 space-y-6">
            {/* Edit Event Form */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#101010] p-6 space-y-5">
              <div className="border-b border-white/[0.08] pb-4">
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                  Settings
                </span>
                <h2 className="font-heading text-lg text-white mt-0.5">
                  Update Event
                </h2>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-text-secondary">
                    Event Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={150}
                    required
                    className="w-full rounded-xl border border-white/[0.08] bg-[#070708] px-3.5 py-2.5 text-xs text-white focus:border-primary/40 focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-text-secondary">
                    Description
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    maxLength={1000}
                    placeholder="Add notes or overview for this event..."
                    className="w-full rounded-xl border border-white/[0.08] bg-[#070708] px-3.5 py-2.5 text-xs text-white placeholder:text-text-secondary/40 focus:border-primary/40 focus:outline-none resize-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-text-secondary">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as EventStatus)}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#070708] px-3.5 py-2.5 text-xs text-white focus:border-primary/40 focus:outline-none"
                  >
                    <option value="UPCOMING">Upcoming</option>
                    <option value="ONGOING">Ongoing</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-black hover:bg-primary/90 disabled:opacity-60 transition cursor-pointer"
                >
                  {saving ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </form>

              <div className="rounded-xl border border-white/[0.06] bg-[#070708] p-3.5 flex items-center gap-2.5 text-[11px] text-text-secondary">
                <CheckCircle2 size={14} className="text-primary shrink-0" />
                <span>Created on {formatDate(event.createdAt)}</span>
              </div>
            </section>

            {/* Event QR Code */}
            <section className="rounded-2xl border border-white/[0.07] bg-[#101010] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                    Share Access
                  </span>
                  <h2 className="font-heading text-lg text-white mt-0.5">
                    Event QR Code
                  </h2>
                </div>
                <QrCode size={18} className="text-primary/70" />
              </div>

              <p className="text-xs text-text-secondary leading-relaxed">
                Generate a scannable QR code for guests to access this event.
              </p>

              {qrUrl ? (
                <div className="space-y-4">
                  <div className="flex justify-center rounded-xl border border-white/[0.08] bg-[#070708] p-4">
                    <div className="rounded-xl bg-white p-3">
                      <img
                        src={qrUrl}
                        alt="Event QR Code"
                        className="h-44 w-44 object-contain"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={qrUrl}
                      download={`${event.name.trim().replace(/\s+/g, "-").toLowerCase() || "event"}-qr.png`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2.5 text-xs font-bold text-black hover:bg-primary/90 transition"
                    >
                      <Download size={14} />
                      Download
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyEventLink()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#070708] px-3.5 py-2.5 text-xs font-medium text-text-secondary hover:border-primary/30 hover:text-white transition cursor-pointer"
                    >
                      <Copy size={14} />
                      Copy Link
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleGenerateQr()}
                  disabled={qrLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-xs font-semibold text-primary hover:bg-primary/20 disabled:opacity-60 transition cursor-pointer"
                >
                  {qrLoading ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : (
                    <QrCode size={14} />
                  )}
                  {qrLoading ? "Generating QR..." : "Generate QR Code"}
                </button>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
