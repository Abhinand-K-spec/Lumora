import {
    CalendarDays,
    ChevronLeft,
    ChevronRight,
    Search,
    AlertCircle,
    RefreshCw,
  } from "lucide-react";
  
  import { useNavigate } from "react-router-dom";
  
  import { useClientEvents } from "../../hooks/useClientEvents";
  
  import ClientEventCard from "../../components/event/clientEventCard";
  
  import type { EventStatus } from "../../types/event.types";
  
  const STATUS_OPTIONS: {
    label: string;
    value: EventStatus | "ALL";
  }[] = [
    { label: "All Events", value: "ALL" },
    { label: "Upcoming", value: "UPCOMING" },
    { label: "Ongoing", value: "ONGOING" },
    { label: "Completed", value: "COMPLETED" },
    { label: "Cancelled", value: "CANCELLED" },
  ];
  
  const MyEvents = () => {
    const navigate = useNavigate();
  
    const {
      events,
      totalEvents,
      filteredCount,
      loading,
      error,
      search,
      status,
      page,
      totalPages,
      setPage,
      handleSearch,
      handleStatusChange,
      retry,
    } = useClientEvents();
  
    const handleViewEvent = (eventId: string) => {
      navigate(`/my-events/${eventId}`);
    };
  
    return (
      <div className="min-h-screen bg-[#070708] px-4
        py-8 text-white sm:px-6 lg:px-10"
      >
        <div className="mx-auto max-w-7xl">
  
          {/* Page header */}
  
          <div className="mb-8">
            <p className="mb-2 text-xs font-medium
              uppercase tracking-widest text-[#F3C86A]"
            >
              Your Memories
            </p>
  
            <h1 className="font-heading text-3xl
              font-semibold sm:text-4xl"
            >
              My Events
            </h1>
  
            <p className="mt-2 text-sm text-gray-400">
              Explore your events, relive your memories
              and download your photographs.
            </p>
          </div>
  
          {/* Search and filter */}
  
          <div className="mb-6 flex flex-col gap-4
            lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="relative w-full lg:max-w-sm">
              <Search
                size={18}
                className="absolute left-4 top-1/2
                  -translate-y-1/2 text-gray-500"
              />
  
              <input
                type="text"
                value={search}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search your events..."
                aria-label="Search events"
                className="w-full rounded-xl border
                  border-white/10 bg-[#101010] py-3
                  pl-11 pr-4 text-sm outline-none
                  transition-colors focus:border-[#F3C86A]/50"
              />
            </div>
  
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={status === option.value}
                  onClick={() =>
                    handleStatusChange(option.value)
                  }
                  className={`whitespace-nowrap rounded-lg
                    px-4 py-2.5 text-sm transition-colors
                    ${
                      status === option.value
                        ? "bg-[#F3C86A] font-medium text-black"
                        : "border border-white/10 bg-[#101010] text-gray-400 hover:text-white"
                    }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
  
          {/* Event count */}
  
          {!loading && !error && (
            <p className="mb-5 text-sm text-gray-500">
              Showing {filteredCount} of {totalEvents} events
            </p>
          )}
  
          {/* Loading state */}
  
          {loading ? (
            <div className="grid grid-cols-1 gap-6
              sm:grid-cols-2 xl:grid-cols-4"
            >
              {Array.from({ length: 8 }).map((_, index) => (
                <div
                  key={index}
                  className="animate-pulse overflow-hidden
                    rounded-2xl border border-white/10
                    bg-[#101010]"
                >
                  <div className="h-44 bg-white/5" />
  
                  <div className="space-y-4 p-5">
                    <div className="h-5 w-3/4 rounded bg-white/5" />
                    <div className="h-4 w-1/2 rounded bg-white/5" />
                    <div className="h-4 w-2/3 rounded bg-white/5" />
                    <div className="h-4 w-1/2 rounded bg-white/5" />
                    <div className="h-8 rounded bg-white/5" />
                  </div>
                </div>
              ))}
            </div>
  
          /* Error state */
  
          ) : error ? (
            <div className="flex min-h-80 flex-col
              items-center justify-center rounded-2xl
              border border-white/10 bg-[#101010] p-6"
            >
              <AlertCircle
                size={40}
                className="mb-4 text-red-400"
              />
  
              <h3 className="text-lg font-semibold">
                Something went wrong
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
  
          /* Empty state */
  
          ) : events.length === 0 ? (
            <div className="flex min-h-80 flex-col
              items-center justify-center rounded-2xl
              border border-white/10 bg-[#101010] p-6
              text-center"
            >
              <div className="mb-5 rounded-full
                bg-[#F3C86A]/10 p-5"
              >
                <CalendarDays
                  size={32}
                  className="text-[#F3C86A]"
                />
              </div>
  
              <h3 className="text-xl font-semibold">
                {totalEvents === 0
                  ? "No events yet"
                  : "No matching events"}
              </h3>
  
              <p className="mt-2 max-w-sm text-sm text-gray-400">
                {totalEvents === 0
                  ? "Your events will appear here once your photographer creates an event for your booking."
                  : "Try changing your search or status filter."}
              </p>
  
              {totalEvents > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    handleSearch("");
                    handleStatusChange("ALL");
                  }}
                  className="mt-5 text-sm font-medium
                    text-[#F3C86A]"
                >
                  Clear Filters
                </button>
              )}
            </div>
  
          /* Event cards */
  
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6
                sm:grid-cols-2 xl:grid-cols-4"
              >
                {events.map((item) => (
                  <ClientEventCard
                    key={item.event._id}
                    item={item}
                    onClick={handleViewEvent}
                  />
                ))}
              </div>
  
              {/* Pagination */}
  
              {totalPages > 1 && (
                <div className="mt-8 flex items-center
                  justify-center gap-4"
                >
                  <button
                    type="button"
                    aria-label="Previous page"
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                    className="rounded-lg border
                      border-white/10 p-2
                      hover:border-[#F3C86A]/40
                      disabled:cursor-not-allowed
                      disabled:opacity-30"
                  >
                    <ChevronLeft size={20} />
                  </button>
  
                  <span className="text-sm text-gray-400">
                    Page {page} of {totalPages}
                  </span>
  
                  <button
                    type="button"
                    aria-label="Next page"
                    disabled={page === totalPages}
                    onClick={() => setPage(page + 1)}
                    className="rounded-lg border
                      border-white/10 p-2
                      hover:border-[#F3C86A]/40
                      disabled:cursor-not-allowed
                      disabled:opacity-30"
                  >
                    <ChevronRight size={20} />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  };
  
  export default MyEvents;