import {
    CalendarDays,
    Camera,
    Clock,
    Images,
    MapPin,
    FileText,
  } from "lucide-react";
  
  import type {
    ClientEventDetails,
  } from "../../types/event.types";
  
  interface ClientEventOverviewProps {
    details: ClientEventDetails;
  }
  
  const ClientEventOverview = ({
    details,
  }: ClientEventOverviewProps) => {
    const { event, totalPhotos } = details;
  
    const photographerName =
      typeof event.photographerId === "object"
        ? event.photographerId?.name ?? "Photographer"
        : "Photographer";
  
    const photographerEmail =
      typeof event.photographerId === "object"
        ? event.photographerId?.email
        : undefined;
  
    const programs = [...event.programs].sort(
      (a, b) =>
        new Date(a.date).getTime() -
        new Date(b.date).getTime()
    );
  
    const formatDate = (date: string) => {
      return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    };
  
    return (
      <div className="space-y-6">
  
        {/* Event information */}
  
        <div className="rounded-2xl border border-white/10
          bg-[#101010] p-6"
        >
          <div className="mb-6 flex items-center gap-3">
            <FileText
              size={20}
              className="text-[#F3C86A]"
            />
  
            <h2 className="font-heading text-lg font-semibold">
              Event Information
            </h2>
          </div>
  
          <div className="grid grid-cols-1 gap-6
            sm:grid-cols-2"
          >
            <div>
              <p className="text-sm text-gray-500">
                Event Name
              </p>
  
              <p className="mt-1 font-medium">
                {event.name}
              </p>
            </div>
  
            <div>
              <p className="text-sm text-gray-500">
                Event Status
              </p>
  
              <p className="mt-1 font-medium">
                {event.status}
              </p>
            </div>
  
            <div>
              <p className="text-sm text-gray-500">
                Booking Reference
              </p>
  
              <p className="mt-1 break-all font-medium">
                {event.bookingId}
              </p>
            </div>
  
            <div>
              <p className="text-sm text-gray-500">
                Created On
              </p>
  
              <p className="mt-1 font-medium">
                {formatDate(event.createdAt)}
              </p>
            </div>
  
            <div>
              <p className="text-sm text-gray-500">
                Total Photographs
              </p>
  
              <div className="mt-1 flex items-center gap-2">
                <Images
                  size={16}
                  className="text-[#F3C86A]"
                />
  
                <span className="font-medium">
                  {totalPhotos.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
  
          {event.description && (
            <div className="mt-6 border-t border-white/10 pt-5">
              <p className="mb-2 text-sm text-gray-500">
                Description
              </p>
  
              <p className="whitespace-pre-wrap text-sm
                leading-relaxed text-gray-300"
              >
                {event.description}
              </p>
            </div>
          )}
        </div>
  
        {/* Photographer information */}
  
        <div className="rounded-2xl border border-white/10
          bg-[#101010] p-6"
        >
          <h2 className="mb-5 font-heading text-lg
            font-semibold"
          >
            Your Photographer
          </h2>
  
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0
              items-center justify-center rounded-full
              bg-[#F3C86A]/10"
            >
              <Camera
                size={24}
                className="text-[#F3C86A]"
              />
            </div>
  
            <div className="min-w-0">
              <h3 className="truncate font-medium">
                {photographerName}
              </h3>
  
              {photographerEmail && (
                <p className="mt-1 break-all text-sm
                  text-gray-400"
                >
                  {photographerEmail}
                </p>
              )}
            </div>
          </div>
        </div>
  
        {/* Event programs */}
  
        <div className="rounded-2xl border border-white/10
          bg-[#101010] p-6"
        >
          <div className="mb-6 flex items-center gap-3">
            <CalendarDays
              size={20}
              className="text-[#F3C86A]"
            />
  
            <h2 className="font-heading text-lg font-semibold">
              Event Programs
            </h2>
          </div>
  
          {programs.length === 0 ? (
            <p className="text-sm text-gray-400">
              No programs available for this event.
            </p>
          ) : (
            <div className="space-y-4">
              {programs.map((program, index) => (
                <div
                  key={`${program.name}-${program.date}-${index}`}
                  className="flex gap-4 rounded-xl border
                    border-white/5 bg-white/[0.02] p-4"
                >
                  <div className="flex h-10 w-10 shrink-0
                    items-center justify-center rounded-full
                    bg-[#F3C86A]/10 text-sm font-medium
                    text-[#F3C86A]"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </div>
  
                  <div className="min-w-0 space-y-2">
                    <h3 className="font-medium">
                      {program.name}
                    </h3>
  
                    <div className="flex items-center gap-2
                      text-sm text-gray-400"
                    >
                      <Clock size={15} className="shrink-0" />
  
                      {formatDate(program.date)}
                    </div>
  
                    {program.location && (
                      <div className="flex items-center gap-2
                        text-sm text-gray-400"
                      >
                        <MapPin
                          size={15}
                          className="shrink-0"
                        />
  
                        {program.location}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };
  
  export default ClientEventOverview;