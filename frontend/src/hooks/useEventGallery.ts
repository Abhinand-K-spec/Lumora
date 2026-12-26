import {
    useCallback,
    useEffect,
    useRef,
    useState,
  } from "react";
  
  import  eventService  from "../services/eventService";
  import type { EventPhoto } from "../types/event.types";
  
  const PAGE_SIZE = 30;
  
  export const useEventGallery = (eventId: string) => {
    const [photos, setPhotos] = useState<EventPhoto[]>([]);
    const [totalPhotos, setTotalPhotos] = useState(0);
  
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
  
    const [hasMore, setHasMore] = useState(true);
    const [error, setError] = useState<string | null>(null);
  
    const cursorRef = useRef<string | null>(null);
    const hasMoreRef = useRef(true);
    const isFetchingRef = useRef(false);
    const requestIdRef = useRef(0);
  
    const fetchPhotos = useCallback(
      async (initialLoad: boolean = false) => {
        if (isFetchingRef.current) {
          return;
        }
  
        if (!initialLoad && !hasMoreRef.current) {
          return;
        }
  
        isFetchingRef.current = true;
  
        const requestId = ++requestIdRef.current;
  
        setError(null);
  
        if (initialLoad) {
          setLoading(true);
        } else {
          setLoadingMore(true);
        }
  
        try {
          const response =
            await eventService.getClientEventPhotos(
              eventId,
              {
                limit: PAGE_SIZE,
                ...(!initialLoad &&
                  cursorRef.current && {
                    cursor: cursorRef.current,
                  }),
              }
            );
  
          if (requestId !== requestIdRef.current) {
            return;
          }
  
          const {
            photos: fetchedPhotos,
            nextCursor,
            hasMore: moreAvailable,
            totalPhotos: count,
          } = response.data;
  
          const canLoadMore =
            moreAvailable &&
            Boolean(nextCursor) &&
            nextCursor !== cursorRef.current;
  
          cursorRef.current = nextCursor;
          hasMoreRef.current = canLoadMore;
  
          setHasMore(canLoadMore);
          setTotalPhotos(count);
  
          setPhotos((previous) => {
            const existingPhotos = initialLoad
              ? []
              : previous;
  
            const photoMap = new Map(
              existingPhotos.map((photo) => [
                photo._id,
                photo,
              ])
            );
  
            fetchedPhotos.forEach((photo) => {
              photoMap.set(photo._id, photo);
            });
  
            return Array.from(photoMap.values());
          });
        } catch {
          if (requestId !== requestIdRef.current) {
            return;
          }
  
          setError("Unable to fetch event photographs");
        } finally {
          if (requestId === requestIdRef.current) {
            isFetchingRef.current = false;
  
            setLoading(false);
            setLoadingMore(false);
          }
        }
      },
      [eventId]
    );
  
    useEffect(() => {
      cursorRef.current = null;
      hasMoreRef.current = true;
      isFetchingRef.current = false;
  
      setPhotos([]);
      setTotalPhotos(0);
      setHasMore(true);
      setLoadingMore(false);
      setError(null);
  
      void fetchPhotos(true);
  
      return () => {
        requestIdRef.current += 1;
        isFetchingRef.current = false;
      };
    }, [fetchPhotos]);
  
    const loadMore = useCallback(() => {
      void fetchPhotos(false);
    }, [fetchPhotos]);
  
    const retry = () => {
      void fetchPhotos(photos.length === 0);
    };
  
    return {
      photos,
      totalPhotos,
      loading,
      loadingMore,
      hasMore,
      error,
      loadMore,
      retry,
    };
  };