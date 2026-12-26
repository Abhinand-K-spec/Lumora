import {
  ArrowUpRight,
  CalendarDays,
  Camera,
  Images,
  MapPin,
} from "lucide-react";

import type {
  ClientEventSummary,
  EventStatus,
} from "../../types/event.types";

interface ClientEventCardProps {
  item: ClientEventSummary;
  onClick: (eventId: string) => void;
}

const STATUS_STYLES: Record<EventStatus, string> = {
  UPCOMING: "bg-blue-500/10 text-blue-400",
  ONGOING: "bg-amber-500/10 text-amber-400",
  COMPLETED: "bg-green-500/10 text-green-400",
  CANCELLED: "bg-red-500/10 text-red-400",
};

const ClientEventCard = ({
  item,
  onClick,
}: ClientEventCardProps) => {
  const { event, totalPhotos } = item;

  const photographerName =
    typeof event.photographerId === "object"
      ? event.photographerId?.name ?? "Photographer"
      : "Photographer";

  const firstProgram = [...event.programs].sort(
    (a, b) =>
      new Date(a.date).getTime() -
      new Date(b.date).getTime()
  )[0];

  const eventDate = firstProgram?.date
    ? new Date(firstProgram.date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "Date not available";

  return (
    <button
      type="button"
      onClick={() => onClick(event._id)}
      className="group w-full overflow-hidden rounded-2xl
        border border-white/10 bg-[#101010] text-left
        transition-all duration-300 hover:border-[#F3C86A]/40"
    >
      {/* Event cover */}

      <div className="relative flex h-44 items-center
        justify-center bg-gradient-to-br
        from-[#242018] to-[#101010]"
      >
        <Camera
          size={48}
          strokeWidth={1}
          className="text-[#F3C86A]/40"
        />

        <span
          className={`absolute right-4 top-4 rounded-full
            px-3 py-1 text-xs font-medium
            ${STATUS_STYLES[event.status]}`}
        >
          {event.status}
        </span>
      </div>

      {/* Event information */}

      <div className="space-y-4 p-5">
        <div>
          <h3 className="font-heading truncate text-lg
            font-semibold text-white"
          >
            {event.name}
          </h3>

          <p className="mt-1 truncate text-sm text-gray-400">
            {photographerName}
          </p>
        </div>

        <div className="space-y-3 text-sm text-gray-400">
          <div className="flex items-center gap-2">
            <CalendarDays size={16} />
            <span>{eventDate}</span>
          </div>

          {firstProgram?.location && (
            <div className="flex items-center gap-2">
              <MapPin size={16} className="shrink-0" />
              <span className="truncate">
                {firstProgram.location}
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Images size={16} />

            <span>
              {totalPhotos.toLocaleString("en-IN")} photos
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between
          border-t border-white/10 pt-4"
        >
          <span className="text-sm font-medium text-[#F3C86A]">
            View Event
          </span>

          <ArrowUpRight
            size={18}
            className="text-[#F3C86A] transition-transform
              group-hover:-translate-y-1
              group-hover:translate-x-1"
          />
        </div>
      </div>
    </button>
  );
};

export default ClientEventCard;