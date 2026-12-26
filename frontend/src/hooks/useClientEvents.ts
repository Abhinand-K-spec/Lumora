import { useEffect, useMemo, useState } from "react";
import eventService from "../services/eventService";

import type {
  ClientEventSummary,
  EventStatus,
} from "../types/event.types";

const PAGE_SIZE = 8;

type EventStatusFilter = EventStatus | "ALL";

export const useClientEvents = () => {
  const [events, setEvents] = useState<ClientEventSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<EventStatusFilter>("ALL");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const fetchEvents = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await eventService.getClientEvents();

        if (!cancelled) {
          setEvents(response.data.events);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to fetch your events");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchEvents();

    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const filteredEvents = useMemo(() => {
    const searchTerm = search.trim().toLowerCase();

    return events.filter(({ event }) => {
      const photographerName =
        typeof event.photographerId === "object"
          ? event.photographerId?.name ?? ""
          : "";

      const matchesSearch =
        event.name.toLowerCase().includes(searchTerm) ||
        photographerName.toLowerCase().includes(searchTerm);

      const matchesStatus =
        status === "ALL" || event.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [events, search, status]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEvents.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedEvents = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;

    return filteredEvents.slice(
      startIndex,
      startIndex + PAGE_SIZE
    );
  }, [filteredEvents, currentPage]);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleStatusChange = (value: EventStatusFilter) => {
    setStatus(value);
    setPage(1);
  };

  const retry = () => {
    setRefreshKey((previous) => previous + 1);
  };

  return {
    events: paginatedEvents,
    totalEvents: events.length,
    filteredCount: filteredEvents.length,
    loading,
    error,
    search,
    status,
    page: currentPage,
    totalPages,
    setPage,
    handleSearch,
    handleStatusChange,
    retry,
  };
};