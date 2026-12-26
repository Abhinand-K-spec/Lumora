import { useState } from "react";
import {
  ArrowLeft,
  CalendarDays,
  Images,
  LayoutDashboard,
  QrCode,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import { useNavigate, useParams } from "react-router-dom";

import { useClientEventDetails } from
  "../../hooks/useClientEventDetails";

import ClientEventOverview from "../../components/event/clientEventOverview";

import type { EventStatus } from "../../types/event.types";
import ClientEventGallery from "../../components/event/ClientEventGallery";

type EventTab = "OVERVIEW" | "GALLERY" | "GUEST_ACCESS";

const TABS = [
  {
    id: "OVERVIEW" as const,
    label: "Overview",
    icon: LayoutDashboard,
  },
  {
    id: "GALLERY" as const,
    label: "Photo Gallery",
    icon: Images,
  },
  {
    id: "GUEST_ACCESS" as const,
    label: "Guest Access",
    icon: QrCode,
  },
];

const STATUS_STYLES: Record<EventStatus, string> = {
  UPCOMING: "bg-blue-500/10 text-blue-400",
  ONGOING: "bg-amber-500/10 text-amber-400",
  COMPLETED: "bg-green-500/10 text-green-400",
  CANCELLED: "bg-red-500/10 text-red-400",
};

const ClientEventDetails = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] =
    useState<EventTab>("OVERVIEW");

  const {
    details,
    loading,
    error,
    retry,
  } = useClientEventDetails(eventId);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#070708]
        px-4 py-8 sm:px-6 lg:px-10"
      >
        <div className="mx-auto max-w-7xl animate-pulse
          space-y-6"
        >
          <div className="h-5 w-36 rounded bg-white/5" />

          <div className="h-10 w-2/5 rounded bg-white/5" />

          <div className="h-5 w-1/4 rounded bg-white/5" />

          <div className="grid grid-cols-1 gap-4
            sm:grid-cols-3"
          >
            {Array.from({ length: 3 }).map((_, index) => (
              <div
                key={index}
                className="h-28 rounded-2xl bg-white/5"
              />
            ))}
          </div>

          <div className="h-12 rounded-xl bg-white/5" />

          <div className="h-72 rounded-2xl bg-white/5" />
        </div>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="flex min-h-screen flex-col
        items-center justify-center bg-[#070708]
        p-6 text-center text-white"
      >
        <AlertCircle
          size={42}
          className="mb-4 text-red-400"
        />

        <h2 className="text-xl font-semibold">
          Unable to load event
        </h2>

        <p className="mt-2 text-sm text-gray-400">
          {error ?? "Event not found"}
        </p>

        <div className="mt-6 flex flex-wrap
          justify-center gap-3"
        >
          <button
            type="button"
            onClick={() => navigate("/my-events")}
            className="rounded-lg border border-white/10
              px-5 py-2.5 text-sm"
          >
            Back to My Events
          </button>

          <button
            type="button"
            onClick={retry}
            className="flex items-center gap-2 rounded-lg
              bg-[#F3C86A] px-5 py-2.5 text-sm
              font-medium text-black"
          >
            <RefreshCw size={16} />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const { event, totalPhotos } = details;

  const photographerName =
    typeof event.photographerId === "object"
      ? event.photographerId?.name ?? "Photographer"
      : "Photographer";

  const stats = [
    {
      label: "Total Photographs",
      value: totalPhotos.toLocaleString("en-IN"),
      icon: Images,
    },
    {
      label: "Event Programs",
      value: event.programs.length,
      icon: CalendarDays,
    },
    {
      label: "Guest Access",
      value:
        event.status === "CANCELLED"
          ? "Unavailable"
          : "Available",
      icon: QrCode,
    },
  ];

  return (
    <div className="min-h-screen bg-[#070708]
      px-4 py-8 text-white sm:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-7xl">

        {/* Back navigation */}

        <button
          type="button"
          onClick={() => navigate("/my-events")}
          className="mb-8 flex items-center gap-2 text-sm
            text-gray-400 transition-colors
            hover:text-[#F3C86A]"
        >
          <ArrowLeft size={18} />
          Back to My Events
        </button>

        {/* Event header */}

        <div className="mb-8 flex flex-wrap items-start
          justify-between gap-4"
        >
          <div>
            <p className="mb-2 text-xs font-medium
              uppercase tracking-widest text-[#F3C86A]"
            >
              Your Event
            </p>

            <h1 className="font-heading text-3xl
              font-semibold sm:text-4xl"
            >
              {event.name}
            </h1>

            <p className="mt-2 text-sm text-gray-400">
              Photographed by {photographerName}
            </p>
          </div>

          <span
            className={`rounded-full px-4 py-2 text-xs
              font-medium ${STATUS_STYLES[event.status]}`}
          >
            {event.status}
          </span>
        </div>

        {/* Event statistics */}

        <div className="mb-8 grid grid-cols-1 gap-4
          sm:grid-cols-3"
        >
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex items-center gap-4 rounded-2xl
                border border-white/10 bg-[#101010] p-5"
            >
              <div className="rounded-xl bg-[#F3C86A]/10 p-3">
                <stat.icon
                  size={23}
                  className="text-[#F3C86A]"
                />
              </div>

              <div>
                <p className="text-sm text-gray-400">
                  {stat.label}
                </p>

                <p className="mt-1 text-xl font-semibold">
                  {stat.value}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Tab navigation */}

        <div className="mb-6 flex gap-6 overflow-x-auto
          border-b border-white/10"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex shrink-0 items-center gap-2
                whitespace-nowrap border-b-2 px-1 pb-4
                text-sm font-medium transition-colors
                ${
                  activeTab === tab.id
                    ? "border-[#F3C86A] text-[#F3C86A]"
                    : "border-transparent text-gray-400 hover:text-white"
                }`}
            >
              <tab.icon size={18} />
              {tab.label}

              {tab.id === "GALLERY" && (
                <span className="rounded-full
                  bg-white/5 px-2 py-0.5 text-xs"
                >
                  {totalPhotos}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab content */}

        {activeTab === "OVERVIEW" && (
          <ClientEventOverview details={details} />
        )}

{activeTab === "GALLERY" && (
  <ClientEventGallery
    key={event._id}
    eventId={event._id}
  />
)}

        {activeTab === "GUEST_ACCESS" && (
          <div className="rounded-2xl border
            border-white/10 bg-[#101010] p-12 text-center"
          >
            <QrCode
              size={40}
              className="mx-auto mb-4 text-[#F3C86A]"
            />

            <h2 className="text-lg font-semibold">
              Guest Access
            </h2>

            <p className="mt-2 text-sm text-gray-400">
              Guest access implementation pending.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientEventDetails;