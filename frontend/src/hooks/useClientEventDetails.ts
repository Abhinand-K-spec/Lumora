import { useEffect, useState } from "react";
import  eventService  from "../services/eventService";

import type {
  ClientEventDetails,
} from "../types/event.types";

export const useClientEventDetails = (
  eventId: string | undefined
) => {
  const [details, setDetails] =
    useState<ClientEventDetails | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    setDetails(null);
    setError(null);

    if (!eventId) {
      setError("Event ID is required");
      setLoading(false);
      return;
    }

    const fetchEventDetails = async () => {
      try {
        setLoading(true);

        const response =
          await eventService.getClientEventDetails(eventId);

        if (!cancelled) {
          setDetails(response.data);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to fetch event details");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void fetchEventDetails();

    return () => {
      cancelled = true;
    };
  }, [eventId, refreshKey]);

  const retry = () => {
    setRefreshKey((previous) => previous + 1);
  };

  return {
    details,
    loading,
    error,
    retry,
  };
};