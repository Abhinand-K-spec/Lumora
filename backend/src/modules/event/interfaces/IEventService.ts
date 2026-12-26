import type { IEvent } from "../../../shared/interfaces/iEvent.js";
import type { IEventPhoto } from "../../../shared/interfaces/IEventPhoto.js";
import type { CreateEventDTO, UpdateEventDTO } from "../dtos/createEventDto.js";

export interface GuestPhotoMatch {
  photo: IEventPhoto;
  similarity: number;
}

export interface GuestPhotoSearchResult {
  eventId: string;
  totalMatches: number;
  matches: GuestPhotoMatch[];
}
export interface CreateEventPhotoUploadInput {
  originalFilename: string;
  mimeType: string;
  fileSize: number;
}

export interface EventPhotoUploadUrl {
  photoId: string;
  storageKey: string;
  uploadUrl: string;
  expiresIn: number;
}

export interface CreateEventPhotoBatchUploadInput {
  files: CreateEventPhotoUploadInput[];
}

export interface EventPhotoBatchUploadResult {
  uploads: EventPhotoUploadUrl[];
  totalFiles: number;
}

export interface CompleteEventPhotoBatchInput {
  photoIds: string[];
}

export interface EventPhotoCompletionResult {
  photoId: string;
  success: boolean;
  photo?: IEventPhoto;
  error?: string;
}

export interface EventPhotoBatchCompletionResult {
  totalFiles: number;
  successful: number;
  failed: number;
  results: EventPhotoCompletionResult[];
}

export type RenewEventPhotoUploadResult =
  | {
      status: "UPLOAD_REQUIRED";
      upload: EventPhotoUploadUrl;
    }
  | {
      status: "ALREADY_UPLOADED";
      photoId: string;
    };

    export interface ClientEventSummary {
      event: IEvent;
      totalPhotos: number;
    }
    
    export interface ClientEventDetails {
      event: IEvent;
      totalPhotos: number;
    }
    
    export interface ClientEventGalleryOptions {
      cursor?: string;
      limit?: number;
    }
    
    export interface ClientEventGalleryResult {
      photos: IEventPhoto[];
      nextCursor: string | null;
      hasMore: boolean;
      totalPhotos: number;
    }

export interface IEventService {
  createEvent(photographerId: string, data: CreateEventDTO): Promise<IEvent>;

  getPhotographerEvents(photographerId: string): Promise<IEvent[]>;

  getEventById(eventId: string, photographerId: string): Promise<IEvent>;

  getEventByBookingId(
    bookingId: string,
    photographerId: string
  ): Promise<IEvent | null>;

  getPublicEvent(publicId: string): Promise<IEvent>;

  updateEvent(
    eventId: string,
    photographerId: string,
    data: UpdateEventDTO
  ): Promise<IEvent>;

  generateQRCode(eventId: string, photographerId: string): Promise<Buffer>;

  createEventPhotoUpload(
    eventId: string,
    photographerId: string,
    input: CreateEventPhotoUploadInput
  ): Promise<EventPhotoUploadUrl>;

  completeEventPhotoUpload(
    eventId: string,
    photographerId: string,
    photoId: string
  ): Promise<IEventPhoto>;
  getEventPhotos(
    eventId: string,
    photographerId: string
  ): Promise<IEventPhoto[]>;

  getPublicEventPhotos(publicId: string): Promise<IEventPhoto[]>;

  findGuestPhotos(
    publicId: string,
    file: Express.Multer.File
  ): Promise<GuestPhotoSearchResult>;

  createBatchEventPhotoUpload(
    eventId: string,
    photographerId: string,
    input: CreateEventPhotoBatchUploadInput
  ): Promise<EventPhotoBatchUploadResult>;

  completeBatchEventPhotoUpload(
    eventId: string,
    photographerId: string,
    input: CompleteEventPhotoBatchInput
  ): Promise<EventPhotoBatchCompletionResult>;

  renewEventPhotoUploadUrl(
    eventId: string,
    photographerId: string,
    photoId: string
  ): Promise<RenewEventPhotoUploadResult>;
  
  getClientEvents(
    userId: string
  ): Promise<ClientEventSummary[]>;
  
  getClientEventDetails(
    eventId: string,
    userId: string
  ): Promise<ClientEventDetails>;
  
  getClientEventPhotos(
    eventId: string,
    userId: string,
    options: ClientEventGalleryOptions
  ): Promise<ClientEventGalleryResult>;
  
  generateClientEventQRCode(
    eventId: string,
    userId: string
  ): Promise<Buffer>;
  
  getClientEventPhotoDownloadUrl(
    eventId: string,
    userId: string,
    photoId: string
  ): Promise<string>;
}
