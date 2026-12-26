import api from "../api/axios";
import API_ENDPOINTS from "../constants/apiEndpoints";

import type {
  EventItem,
  CreateEventPayload,
  UpdateEventPayload,
  CompleteEventPhotoBatchInput,
  EventPhoto,
  CreateEventPhotoBatchUploadInput,
  EventPhotoBatchUploadResult,
  EventPhotoUploadUrl,
  CreateEventPhotoUploadInput,
  EventPhotoBatchCompletionResult,
  RenewEventPhotoUploadResult,
  GuestPhotoSearchResult,
  ClientEventsResponse,
  ClientEventDetails,
  ClientEventGalleryResult,
  ClientEventGalleryOptions,
  ClientEventPhotoDownloadResponse,
} from "../types/event.types";

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

const eventService = {
  createEvent: (payload: CreateEventPayload) =>
    api.post<ApiResponse<{ event: EventItem }>>(
      API_ENDPOINTS.EVENTS.BASE,
      payload
    ),

  getPhotographerEvents: () =>
    api.get<ApiResponse<{ events: EventItem[] }>>(
      API_ENDPOINTS.EVENTS.PHOTOGRAPHER
    ),

  getEventById: (eventId: string) =>
    api.get<ApiResponse<{ event: EventItem }>>(
      API_ENDPOINTS.EVENTS.BY_ID(eventId)
    ),

  getEventByBookingId: (bookingId: string) =>
    api.get<ApiResponse<{ event: EventItem | null }>>(
      API_ENDPOINTS.EVENTS.BY_BOOKING(bookingId)
    ),

  getPublicEvent: (publicId: string) =>
    api.get<ApiResponse<{ event: EventItem }>>(
      API_ENDPOINTS.EVENTS.PUBLIC(publicId)
    ),

  updateEvent: (eventId: string, payload: UpdateEventPayload) =>
    api.patch<ApiResponse<{ updatedEvent: EventItem }>>(
      API_ENDPOINTS.EVENTS.BY_ID(eventId),
      payload
    ),
  getEventQR: (eventId: string) =>
    api.get<Blob>(API_ENDPOINTS.EVENTS.QR(eventId), {
      responseType: "blob",
    }),

    // Retrieve event photos
getEventPhotos: (eventId: string) =>
  api.get<ApiResponse<{ photos: EventPhoto[] }>>(
    API_ENDPOINTS.EVENTS.PHOTOS(eventId)
  ),

// Generate a single presigned upload URL
createEventPhotoUpload: (
  eventId: string,
  payload: CreateEventPhotoUploadInput
) =>
  api.post<ApiResponse<EventPhotoUploadUrl>>(
    API_ENDPOINTS.EVENTS.PHOTO_UPLOAD_URL(eventId),
    payload
  ),

// Generate batch presigned upload URLs
createBatchEventPhotoUpload: (
  eventId: string,
  payload: CreateEventPhotoBatchUploadInput
) =>
  api.post<ApiResponse<EventPhotoBatchUploadResult>>(
    API_ENDPOINTS.EVENTS.PHOTO_UPLOAD_URLS(eventId),
    payload
  ),

// Complete a single photo upload
completeEventPhotoUpload: (
  eventId: string,
  photoId: string
) =>
  api.post<ApiResponse<{ photo: EventPhoto }>>(
    API_ENDPOINTS.EVENTS.PHOTO_COMPLETE(eventId, photoId)
  ),

// Complete multiple photo uploads
completeBatchEventPhotoUpload: (
  eventId: string,
  payload: CompleteEventPhotoBatchInput
) =>
  api.post<ApiResponse<EventPhotoBatchCompletionResult>>(
    API_ENDPOINTS.EVENTS.PHOTO_COMPLETE_BATCH(eventId),
    payload
  ),
  renewEventPhotoUploadUrl: (
    eventId: string,
    photoId: string
  ) =>
    api.post<ApiResponse<RenewEventPhotoUploadResult>>(
      API_ENDPOINTS.EVENTS.PHOTO_RENEW_UPLOAD_URL(
        eventId,
        photoId
      )
    ),

  getPublicEventPhotos: (publicId: string) =>
    api.get<ApiResponse<{ photos: EventPhoto[] }>>(
      API_ENDPOINTS.EVENTS.PUBLIC_PHOTOS(publicId)
    ),

  findGuestPhotos: (publicId: string, selfieFile: File) => {
    const formData = new FormData();
    formData.append("image", selfieFile);

    return api.post<ApiResponse<GuestPhotoSearchResult>>(
      API_ENDPOINTS.EVENTS.FIND_MY_PHOTOS(publicId),
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      }
    );
  },
  async getClientEvents() {
    const response = await api.get<
      ApiResponse<ClientEventsResponse>
    >(API_ENDPOINTS.EVENTS.CLIENT);
  
    return response.data;
  },
  async getClientEventDetails(eventId: string) {
    const response = await api.get<
      ApiResponse<ClientEventDetails>
    >(
      API_ENDPOINTS.EVENTS.CLIENT_BY_ID(eventId)
    );
  
    return response.data;
  },
  async getClientEventPhotos(
    eventId: string,
    options: ClientEventGalleryOptions = {}
  ) {
    const response = await api.get<
      ApiResponse<ClientEventGalleryResult>
    >(
      API_ENDPOINTS.EVENTS.CLIENT_PHOTOS(eventId),
      {
        params: {
          limit: options.limit ?? 30,
          ...(options.cursor && {
            cursor: options.cursor,
          }),
        },
      }
    );
  
    return response.data;
  },
  async getClientEventQR(eventId: string): Promise<Blob> {
    const response = await api.get<Blob>(
      API_ENDPOINTS.EVENTS.CLIENT_QR(eventId),
      {
        responseType: "blob",
      }
    );
  
    return response.data;
  },
  async getClientEventPhotoDownloadUrl(
    eventId: string,
    photoId: string
  ) {
    const response = await api.get<
      ApiResponse<ClientEventPhotoDownloadResponse>
    >(
      API_ENDPOINTS.EVENTS.CLIENT_PHOTO_DOWNLOAD(
        eventId,
        photoId
      )
    );
  
    return response.data;
  },
};


export default eventService;
