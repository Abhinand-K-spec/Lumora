
import type { Types } from "mongoose";

export type EventPhotoUploadStatus =
  | "PENDING"
  | "UPLOADED";

export type EventPhotoProcessingStatus =
  | "PENDING"
  | "PROCESSING"
  | "INDEXED"
  | "FAILED";

export interface IEventPhoto {
  _id?: Types.ObjectId;

  eventId: Types.ObjectId;
  photographerId: Types.ObjectId;

  // R2 storage information
  storageKey: string;
  imageUrl?: string;

  // Original image metadata
  originalFilename: string;
  mimeType: string;
  fileSize: number;

  // AI processing information
  faceCount: number;
  uploadStatus: EventPhotoUploadStatus;
  processingStatus: EventPhotoProcessingStatus;
  errorMessage?: string;

  createdAt?: Date;
  updatedAt?: Date;
}
