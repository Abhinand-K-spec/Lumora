export interface EventProgram {
    name: string;
    date: string;
    location?: string;
    coordinates?: [number, number];
  }
  
  export type EventStatus =
    | "UPCOMING"
    | "ONGOING"
    | "COMPLETED"
    | "CANCELLED";
  
  export interface EventPhotographerInfo {
    _id: string;
    name: string;
    email?: string;
  }

  export interface EventItem {
    _id: string;
    bookingId: string;
    photographerId: string | EventPhotographerInfo;
    userId: string;
    name: string;
    description?: string;
    programs: EventProgram[];
    publicId: string;
    status: EventStatus;
    createdAt: string;
    updatedAt: string;
  }
  
  export interface CreateEventPayload {
    bookingId: string;
    name: string;
    description?: string;
  }
  
  export interface UpdateEventPayload {
    name?: string;
    description?: string;
    status?: EventStatus;
  }

  export type EventPhotoUploadStatus =
  | "PENDING"
  | "UPLOADED";

export type EventPhotoProcessingStatus =
  | "PENDING"
  | "PROCESSING"
  | "INDEXED"
  | "FAILED";

export type EventPhotoMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp";


  export interface EventPhoto {
    _id: string;
    eventId: string;
    photographerId: string;
    storageKey: string;
    originalFilename: string;
    mimeType: EventPhotoMimeType;
    fileSize: number;
    imageUrl?: string;
    uploadStatus: EventPhotoUploadStatus;
    processingStatus: EventPhotoProcessingStatus;
    faceCount: number;
    errorMessage?: string;
    createdAt: string;
    updatedAt: string;
  }
  
  export interface CreateEventPhotoUploadInput {
    originalFilename: string;
    mimeType: EventPhotoMimeType;
    fileSize: number;
  }
  
  export interface CreateEventPhotoBatchUploadInput {
    files: CreateEventPhotoUploadInput[];
  }


  export interface EventPhotoUploadUrl {
    photoId: string;
    storageKey: string;
    uploadUrl: string;
    expiresIn: number;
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
    photo?: EventPhoto;
    error?: string;
  }
  
  export interface EventPhotoBatchCompletionResult {
    totalFiles: number;
    successful: number;
    failed: number;
    results: EventPhotoCompletionResult[];
  }

  export type LocalPhotoUploadStatus =
  | "QUEUED"
  | "PREPARING"
  | "UPLOADING"
  | "VERIFYING"
  | "COMPLETED"
  | "FAILED";

  export interface LocalEventPhotoUpload {
    id: string;
    file: File;
    photoId?: string;
    progress: number;
    status: LocalPhotoUploadStatus;
    error?: string;
  
    failureStage?: EventPhotoUploadFailureStage;
  
    r2Uploaded?: boolean;
  }
export type EventPhotoUploadFailureStage =
  | "VALIDATION"
  | "PREPARATION"
  | "UPLOAD"
  | "COMPLETION";

  export type RenewEventPhotoUploadResult =
  | {
      status: "UPLOAD_REQUIRED";
      upload: EventPhotoUploadUrl;
    }
  | {
      status: "ALREADY_UPLOADED";
      photoId: string;
    };

  export interface GuestPhotoMatch {
    photo: EventPhoto;
    similarity: number;
  }

  export interface GuestPhotoSearchResult {
    eventId: string;
    totalMatches: number;
    matches: GuestPhotoMatch[];
  }

  export interface ClientEventSummary {
    event: EventItem;
    totalPhotos: number;
  }
  
  export interface ClientEventDetails {
    event: EventItem;
    totalPhotos: number;
  }
  
  export interface ClientEventsResponse {
    events: ClientEventSummary[];
  }
  
  export interface ClientEventGalleryOptions {
    cursor?: string;
    limit?: number;
  }
  
  export interface ClientEventGalleryResult {
    photos: EventPhoto[];
    nextCursor: string | null;
    hasMore: boolean;
    totalPhotos: number;
  }
  
  export interface ClientEventPhotoDownloadResponse {
    downloadUrl: string;
  }