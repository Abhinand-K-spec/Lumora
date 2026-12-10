import { randomBytes } from "node:crypto";
import QRCode from "qrcode";
import {
  AUTH_MESSAGES,
  BOOKING_MESSAGES,
  EVENT_MESSAGES,
} from "../../../shared/constants/message.constant";
import { HttpStatus } from "../../../shared/enums/HTTP.status.code";
import { AppError } from "../../../shared/errors/AppError";
import type { IEvent } from "../../../shared/interfaces/iEvent";
import type { IEventPhoto } from "../../../shared/interfaces/IEventPhoto";
import { uploadToCloudinary } from "../../../shared/config/cloudinary";
import type { IBookingRepository } from "../../booking/interfaces/IBookingRepository";
import type { IPaymentRepository } from "../../payment/interfaces/IPaymentRepository";
import type { CreateEventDTO, UpdateEventDTO } from "../dtos/createEventDto";
import type { IAiFaceClient } from "../interfaces/IAiFaceClient";
import type { IEventPhotoRepository } from "../interfaces/IEventPhotoRepository";
import type { IEventRepository } from "../interfaces/IEventRepository";
import type {
  CreateEventPhotoUploadInput,
  EventPhotoUploadUrl,
  GuestPhotoMatch,
  GuestPhotoSearchResult,
  IEventService,
} from "../interfaces/IEventService";
import type { IR2StorageService } from "../../../shared/services/R2StorageService";
import { Types } from "mongoose";

export class EventService implements IEventService {
  constructor(
    private readonly _eventRepository: IEventRepository,
    private readonly _bookingRepository: IBookingRepository,
    private readonly _paymentRepository: IPaymentRepository,
    private readonly _eventPhotoRepository: IEventPhotoRepository,
    private readonly _aiFaceClient: IAiFaceClient,
    private readonly _r2StorageService : IR2StorageService
  ) {}

  async createEvent(
    photographerId: string,
    data: CreateEventDTO
  ): Promise<IEvent> {
    const booking = await this._bookingRepository.findById(data.bookingId);

    if (!booking) {
      throw new AppError(
        HttpStatus.NOT_FOUND,
        BOOKING_MESSAGES.BOOKING_NOT_FOUND
      );
    }

    if (booking.photographerId.toString() !== photographerId) {
      throw new AppError(HttpStatus.FORBIDDEN, AUTH_MESSAGES.UNAUTHORIZED);
    }

    if (booking.status !== "ACCEPTED") {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.NOT_ACCEPTED);
    }

    const existingEvent = await this._eventRepository.findByBookingId(
      data.bookingId
    );

    if (existingEvent) {
      throw new AppError(HttpStatus.CONFLICT, EVENT_MESSAGES.EVENT_EXISTING);
    }

    const payments = await this._paymentRepository.findByBookingId(
      data.bookingId
    );

    const successfulAdvancePayment = payments.find(
      (payment) =>
        payment.paymentType === "ADVANCE" && payment.status === "SUCCESS"
    );

    if (!successfulAdvancePayment) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ADVANCE_PAYMENT_NOT_SUCCESS
      );
    }

    const eventName = data.name.trim();

    if (!eventName) {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.NO_NAME);
    }
    const programs = booking.events.map((event) => ({
      name: event.eventType,
      date: event.eventDate,
      ...(event.location && { location: event.location }),
      ...(event.coordinates && { coordinates: event.coordinates }),
    }));

    const publicId = randomBytes(16).toString("hex");

    const eventPayload: Partial<IEvent> = {
      bookingId: booking._id!,
      photographerId: booking.photographerId,
      userId: booking.userId,
      name: eventName,
      ...(data.description?.trim() && {
        description: data.description.trim(),
      }),
      programs,
      publicId,
      status: "UPCOMING",
    };

    const createdEvent = await this._eventRepository.create(eventPayload);

    return createdEvent;
  }

  async getPhotographerEvents(photographerId: string): Promise<IEvent[]> {
    return await this._eventRepository.findByPhotographerId(photographerId);
  }

  async getEventById(eventId: string, photographerId: string): Promise<IEvent> {
    const event = await this._eventRepository.findById(eventId);

    if (!event) {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.NOT_FOUND);
    }

    if (event.photographerId.toString() !== photographerId) {
      throw new AppError(HttpStatus.FORBIDDEN, AUTH_MESSAGES.UNAUTHORIZED);
    }

    return event;
  }

  async getEventByBookingId(
    bookingId: string,
    photographerId: string
  ): Promise<IEvent | null> {
    const event = await this._eventRepository.findByBookingId(bookingId);

    if (!event) {
      return null;
    }

    if (event.photographerId.toString() !== photographerId) {
      throw new AppError(HttpStatus.FORBIDDEN, AUTH_MESSAGES.UNAUTHORIZED);
    }

    return event;
  }

  async getPublicEvent(publicId: string): Promise<IEvent> {
    const event = await this._eventRepository.findByPublicId(publicId);

    if (!event) {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.NOT_FOUND);
    }

    if (event.status === "CANCELLED") {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.NOT_AVAILABLE);
    }

    return event;
  }

  async updateEvent(
    eventId: string,
    photographerId: string,
    data: UpdateEventDTO
  ): Promise<IEvent> {
    const event = await this.getEventById(eventId, photographerId);

    const updatedEvent = await this._eventRepository.update(
      event._id!.toString(),
      {
        ...(data.name !== undefined && {
          name: data.name.trim(),
        }),
        ...(data.description !== undefined && {
          description: data.description.trim(),
        }),
        ...(data.status !== undefined && {
          status: data.status,
        }),
      }
    );

    if (!updatedEvent) {
      throw new AppError(
        HttpStatus.INTERNAL_SERVER_ERROR,
        EVENT_MESSAGES.UNABLE_TO_UPDATE
      );
    }

    return updatedEvent;
  }

  async generateQRCode(eventId: string, photographerId: string): Promise<Buffer> {
    if (!eventId) {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.ID_REQUIRED);
    }

    const event = await this._eventRepository.findById(eventId);

    if (!event) {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.NOT_FOUND);
    }

    if (event.photographerId.toString() !== photographerId) {
      throw new AppError(HttpStatus.FORBIDDEN, AUTH_MESSAGES.UNAUTHORIZED);
    }

    const frontendUrl = (process.env.CLIENT_URL ?? "").replace(/\/+$/, "");
    if (!frontendUrl) {
      throw new AppError(
        HttpStatus.INTERNAL_SERVER_ERROR,
        "Client URL is not configured"
      );
    }

    const eventUrl = `${frontendUrl}/events/${event.publicId}`;

    const qrCode = await QRCode.toBuffer(eventUrl, {
      type: "png",
      width: 500,
      margin: 2,
      errorCorrectionLevel: "H",
    });

    return qrCode;
  }

  async createEventPhotoUpload(
    eventId: string,
    photographerId: string,
    input: CreateEventPhotoUploadInput
  ): Promise<EventPhotoUploadUrl> {
    // 1. Validate input
    if (
      !input.originalFilename?.trim() ||
      !input.mimeType ||
      !input.fileSize ||
      input.fileSize <= 0
    ) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        "Invalid event photo upload details"
      );
    }
  
    // 2. Verify event ownership
    const event = await this.getEventById(eventId, photographerId);
  
    const resolvedEventId = event._id!.toString();
  
    // 3. Generate a MongoDB ID before creating the R2 object key
    const photoId = new Types.ObjectId();
  
    // 4. Generate the R2 presigned URL
    const upload = await this._r2StorageService.createEventUploadUrl({
      eventId: resolvedEventId,
      photoId: photoId.toString(),
      contentType: input.mimeType,
      size: input.fileSize,
    });
  
    // 5. Create the photo record
    await this._eventPhotoRepository.create({
      _id: photoId,
      eventId: event._id!,
      photographerId: event.photographerId,
      storageKey: upload.key,
      originalFilename: input.originalFilename.trim(),
      mimeType: input.mimeType,
      fileSize: input.fileSize,
      faceCount: 0,
      uploadStatus: "PENDING",
      processingStatus: "PENDING",
    });
  
    // 6. Return upload details to the frontend
    return {
      photoId: photoId.toString(),
      storageKey: upload.key,
      uploadUrl: upload.uploadUrl,
      expiresIn: upload.expiresIn,
    };
  }

  async completeEventPhotoUpload(
    eventId: string,
    photographerId: string,
    photoId: string
  ): Promise<IEventPhoto> {
    // 1. Verify event ownership
    const event = await this.getEventById(eventId, photographerId);
  
    // 2. Validate photo ID
    if (!Types.ObjectId.isValid(photoId)) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        "Invalid photo ID"
      );
    }
  
    // 3. Retrieve the photo record
    const photo = await this._eventPhotoRepository.findById(photoId);
  
    if (!photo) {
      throw new AppError(
        HttpStatus.NOT_FOUND,
        "Event photo not found"
      );
    }
  
    // 4. Ensure this photo belongs to the requested event
    if (
      photo.eventId.toString() !== event._id!.toString() ||
      photo.photographerId.toString() !== photographerId
    ) {
      throw new AppError(
        HttpStatus.FORBIDDEN,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    // 5. Make completion idempotent
    if (photo.uploadStatus === "UPLOADED") {
      return photo;
    }
  
    // 6. Verify the object actually exists in R2
    const verifiedObject = await this._r2StorageService.verifyEventObject(
      event._id!.toString(),
      photoId,
      photo.fileSize
    );
  
    // 7. Verify the uploaded object's size
    if (verifiedObject.size !== photo.fileSize) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        "Uploaded file size does not match the expected size"
      );
    }
  
    // 8. Mark the photo as uploaded
    const updatedPhoto =
      await this._eventPhotoRepository.updateUploadStatus(
        photoId,
        "UPLOADED"
      );
  
    if (!updatedPhoto) {
      throw new AppError(
        HttpStatus.INTERNAL_SERVER_ERROR,
        "Unable to complete event photo upload"
      );
    }
  
    return updatedPhoto;
  }

  async getEventPhotos(
    eventId: string,
    photographerId: string
  ): Promise<IEventPhoto[]> {
    const event = await this.getEventById(eventId, photographerId);
    return await this._eventPhotoRepository.findByEventId(event._id!.toString());
  }

  async getPublicEventPhotos(publicId: string): Promise<IEventPhoto[]> {
    const event = await this.getPublicEvent(publicId);
    return await this._eventPhotoRepository.findByEventId(event._id!.toString());
  }

  async findGuestPhotos(
    publicId: string,
    file: Express.Multer.File
  ): Promise<GuestPhotoSearchResult> {
    if (!file) {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.SELFIE_REQUIRED);
    }

    const event = await this.getPublicEvent(publicId);
    const resolvedEventId = event._id!.toString();

    const searchResponse = await this._aiFaceClient.searchGuestSelfie(
      resolvedEventId,
      file.buffer,
      file.mimetype,
      file.originalname
    );

    const matchedIds = searchResponse.matches.map((m) => m.photo_id);
    const photos = await this._eventPhotoRepository.findByIds(matchedIds);
    const photoMap = new Map(photos.map((p) => [p._id!.toString(), p]));

    const matches: GuestPhotoMatch[] = [];
    for (const match of searchResponse.matches) {
      const photo = photoMap.get(match.photo_id);
      if (photo) {
        matches.push({
          photo,
          similarity: match.similarity,
        });
      }
    }

    return {
      eventId: resolvedEventId,
      totalMatches: matches.length,
      matches,
    };
  }
}
