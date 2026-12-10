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


export interface IEventService {
  createEvent(
    photographerId: string,
    data: CreateEventDTO
  ): Promise<IEvent>;

  getPhotographerEvents(
    photographerId: string
  ): Promise<IEvent[]>;

  getEventById(
    eventId: string,
    photographerId: string
  ): Promise<IEvent>;

  getEventByBookingId(
    bookingId: string,
    photographerId: string
  ): Promise<IEvent | null>;

  getPublicEvent(
    publicId: string
  ): Promise<IEvent>;

  updateEvent(
    eventId: string,
    photographerId: string,
    data: UpdateEventDTO
  ): Promise<IEvent>;

  generateQRCode(
    eventId: string,
    photographerId: string
  ): Promise<Buffer>;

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

  getPublicEventPhotos(
    publicId: string
  ): Promise<IEventPhoto[]>;

  findGuestPhotos(
    publicId: string,
    file: Express.Multer.File
  ): Promise<GuestPhotoSearchResult>;
}