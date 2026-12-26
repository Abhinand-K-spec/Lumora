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
import { enqueueEventPhotoIndexing } from "../queue/eventPhoto.queue";
import type { IBookingRepository } from "../../booking/interfaces/IBookingRepository";
import type { IPaymentRepository } from "../../payment/interfaces/IPaymentRepository";
import type { CreateEventDTO, UpdateEventDTO } from "../dtos/createEventDto";
import type { IAiFaceClient } from "../interfaces/IAiFaceClient";
import type { IEventPhotoRepository } from "../interfaces/IEventPhotoRepository";
import type { IEventRepository } from "../interfaces/IEventRepository";
import type {
  ClientEventDetails,
  ClientEventGalleryOptions,
  ClientEventGalleryResult,
  ClientEventSummary,
  CompleteEventPhotoBatchInput,
  CreateEventPhotoBatchUploadInput,
  CreateEventPhotoUploadInput,
  EventPhotoBatchCompletionResult,
  EventPhotoBatchUploadResult,
  EventPhotoCompletionResult,
  EventPhotoUploadUrl,
  GuestPhotoMatch,
  GuestPhotoSearchResult,
  IEventService,
  RenewEventPhotoUploadResult,
} from "../interfaces/IEventService";
import type { IR2StorageService } from "../../../shared/services/R2StorageService";
import { Types } from "mongoose";

const MAX_EVENT_PHOTO_BATCH_SIZE = 50;
const EVENT_PHOTO_COMPLETION_CONCURRENCY = 5;

export class EventService implements IEventService {
  constructor(
    private readonly _eventRepository: IEventRepository,
    private readonly _bookingRepository: IBookingRepository,
    private readonly _paymentRepository: IPaymentRepository,
    private readonly _eventPhotoRepository: IEventPhotoRepository,
    private readonly _aiFaceClient: IAiFaceClient,
    private readonly _r2StorageService: IR2StorageService
  ) {}

  private async completeVerifiedEventPhoto(
    photo: IEventPhoto
  ): Promise<IEventPhoto> {
    const photoId = photo._id!.toString();
    const eventId = photo.eventId.toString();

    // Handle repeated completion requests
    if (photo.uploadStatus === "UPLOADED") {
      if (photo.processingStatus !== "INDEXED") {
        await enqueueEventPhotoIndexing({
          eventId,
          photoId,
          storageKey: photo.storageKey,
        });
      }

      return photo;
    }

    // Verify the uploaded object in R2
    await this._r2StorageService.verifyEventObject(
      photo.storageKey,
      photo.fileSize,
      photo.mimeType
    );

    // Update upload status
    const updatedPhoto = await this._eventPhotoRepository.updateUploadStatus(
      photoId,
      "UPLOADED"
    );

    if (!updatedPhoto) {
      throw new AppError(
        HttpStatus.INTERNAL_SERVER_ERROR,
        "Unable to complete event photo upload"
      );
    }

    // Schedule asynchronous AI indexing
    await enqueueEventPhotoIndexing({
      eventId,
      photoId,
      storageKey: updatedPhoto.storageKey,
    });

    return updatedPhoto;
  }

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

  async generateQRCode(
    eventId: string,
    photographerId: string
  ): Promise<Buffer> {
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
    const event = await this.getEventById(eventId, photographerId);

    if (!Types.ObjectId.isValid(photoId)) {
      throw new AppError(HttpStatus.BAD_REQUEST, "Invalid photo ID");
    }

    const photo = await this._eventPhotoRepository.findById(photoId);

    if (!photo) {
      throw new AppError(HttpStatus.NOT_FOUND, "Event photo not found");
    }

    if (
      photo.eventId.toString() !== event._id!.toString() ||
      photo.photographerId.toString() !== photographerId
    ) {
      throw new AppError(HttpStatus.FORBIDDEN, AUTH_MESSAGES.UNAUTHORIZED);
    }

    return await this.completeVerifiedEventPhoto(photo);
  }

  async completeBatchEventPhotoUpload(
    eventId: string,
    photographerId: string,
    input: CompleteEventPhotoBatchInput
  ): Promise<EventPhotoBatchCompletionResult> {
    // 1. Validate batch size
    if (
      !Array.isArray(input.photoIds) ||
      input.photoIds.length === 0 ||
      input.photoIds.length > MAX_EVENT_PHOTO_BATCH_SIZE
    ) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        `Each batch must contain between 1 and ${MAX_EVENT_PHOTO_BATCH_SIZE} photo IDs`
      );
    }

    // 2. Validate all photo IDs
    if (
      input.photoIds.some(
        (id) => typeof id !== "string" || !Types.ObjectId.isValid(id)
      )
    ) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        "One or more photo IDs are invalid"
      );
    }

    // 3. Normalize and remove duplicate IDs
    const photoIds = [
      ...new Set(input.photoIds.map((id) => new Types.ObjectId(id).toString())),
    ];

    // 4. Verify event ownership once
    const event = await this.getEventById(eventId, photographerId);

    const resolvedEventId = event._id!.toString();

    // 5. Retrieve all photo records in one query
    const photos = await this._eventPhotoRepository.findByIds(photoIds);

    const photoMap = new Map(
      photos.map((photo) => [photo._id!.toString(), photo])
    );

    const results: EventPhotoCompletionResult[] = [];

    // 6. Process photos with controlled concurrency
    for (
      let i = 0;
      i < photoIds.length;
      i += EVENT_PHOTO_COMPLETION_CONCURRENCY
    ) {
      const chunk = photoIds.slice(i, i + EVENT_PHOTO_COMPLETION_CONCURRENCY);

      const chunkResults = await Promise.all(
        chunk.map(async (photoId): Promise<EventPhotoCompletionResult> => {
          try {
            const photo = photoMap.get(photoId);

            if (
              !photo ||
              photo.eventId.toString() !== resolvedEventId ||
              photo.photographerId.toString() !== photographerId
            ) {
              return {
                photoId,
                success: false,
                error: "Event photo not found",
              };
            }

            const completedPhoto = await this.completeVerifiedEventPhoto(photo);

            return {
              photoId,
              success: true,
              photo: completedPhoto,
            };
          } catch (error: unknown) {
            console.error(`[BatchPhotoCompletion] Failed: ${photoId}`, error);

            return {
              photoId,
              success: false,
              error:
                error instanceof AppError
                  ? error.message
                  : "Unable to complete photo upload",
            };
          }
        })
      );

      results.push(...chunkResults);
    }

    // 7. Calculate completion statistics
    const successful = results.filter((result) => result.success).length;

    return {
      totalFiles: photoIds.length,
      successful,
      failed: results.length - successful,
      results,
    };
  }

  private async attachGalleryUrls(
    photos: IEventPhoto[]
  ): Promise<IEventPhoto[]> {
    return await Promise.all(
      photos.map(async (photo) => {
        const doc = photo as unknown as { toObject?: () => IEventPhoto };
        const plain =
          typeof doc.toObject === "function" ? doc.toObject() : { ...photo };

        const imageUrl = await this._r2StorageService.getPublicUrl(
          plain.storageKey
        );

        return {
          ...plain,
          imageUrl,
        };
      })
    );
  }

  async getEventPhotos(
    eventId: string,
    photographerId: string
  ): Promise<IEventPhoto[]> {
    const event = await this.getEventById(eventId, photographerId);
    const photos = await this._eventPhotoRepository.findByEventId(
      event._id!.toString()
    );
    return await this.attachGalleryUrls(photos);
  }

  async getPublicEventPhotos(publicId: string): Promise<IEventPhoto[]> {
    const event = await this.getPublicEvent(publicId);
    const photos = await this._eventPhotoRepository.findByEventId(
      event._id!.toString()
    );
    const uploadedPhotos = photos.filter((p) => p.uploadStatus === "UPLOADED");
    return await this.attachGalleryUrls(uploadedPhotos);
  }

  async findGuestPhotos(
    publicId: string,
    file: Express.Multer.File
  ): Promise<GuestPhotoSearchResult> {
    if (!file) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.SELFIE_REQUIRED
      );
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
    const photosWithUrls = await this.attachGalleryUrls(
      photos.filter((p) => p.uploadStatus === "UPLOADED")
    );
    const photoMap = new Map(photosWithUrls.map((p) => [p._id!.toString(), p]));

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

  async createBatchEventPhotoUpload(
    eventId: string,
    photographerId: string,
    input: CreateEventPhotoBatchUploadInput
  ): Promise<EventPhotoBatchUploadResult> {
    // 1. Validate batch size
    if (
      !Array.isArray(input.files) ||
      input.files.length === 0 ||
      input.files.length > MAX_EVENT_PHOTO_BATCH_SIZE
    ) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        `Each batch must contain between 1 and ${MAX_EVENT_PHOTO_BATCH_SIZE} photos`
      );
    }

    // 2. Validate all file metadata
    for (const file of input.files) {
      if (
        !file ||
        typeof file.originalFilename !== "string" ||
        !file.originalFilename.trim() ||
        typeof file.mimeType !== "string" ||
        !file.mimeType.trim() ||
        !Number.isSafeInteger(file.fileSize) ||
        file.fileSize <= 0
      ) {
        throw new AppError(
          HttpStatus.BAD_REQUEST,
          "Invalid event photo upload details"
        );
      }
    }

    // 3. Verify event ownership only once
    const event = await this.getEventById(eventId, photographerId);

    const resolvedEventId = event._id!.toString();

    // 4. Generate presigned URLs concurrently
    const preparedPhotos = await Promise.all(
      input.files.map(async (file) => {
        const photoId = new Types.ObjectId();

        const upload = await this._r2StorageService.createEventUploadUrl({
          eventId: resolvedEventId,
          photoId: photoId.toString(),
          contentType: file.mimeType,
          size: file.fileSize,
        });

        const record: Partial<IEventPhoto> = {
          _id: photoId,
          eventId: event._id!,
          photographerId: event.photographerId,
          storageKey: upload.key,
          originalFilename: file.originalFilename.trim(),
          mimeType: file.mimeType,
          fileSize: file.fileSize,
          faceCount: 0,
          uploadStatus: "PENDING",
          processingStatus: "PENDING",
        };

        const uploadDetails: EventPhotoUploadUrl = {
          photoId: photoId.toString(),
          storageKey: upload.key,
          uploadUrl: upload.uploadUrl,
          expiresIn: upload.expiresIn,
        };

        return {
          record,
          uploadDetails,
        };
      })
    );

    // 5. Insert all photo records in bulk
    await this._eventPhotoRepository.createMany(
      preparedPhotos.map((photo) => photo.record)
    );

    // 6. Return presigned URLs
    return {
      uploads: preparedPhotos.map((photo) => photo.uploadDetails),
      totalFiles: preparedPhotos.length,
    };
  }

  async renewEventPhotoUploadUrl(
    eventId: string,
    photographerId: string,
    photoId: string
  ): Promise<RenewEventPhotoUploadResult> {
    // 1. Verify event ownership

    const event = await this.getEventById(eventId, photographerId);

    // 2. Validate photo ID

    if (!Types.ObjectId.isValid(photoId)) {
      throw new AppError(HttpStatus.BAD_REQUEST, "Invalid photo ID");
    }

    // 3. Retrieve existing photo record

    const photo = await this._eventPhotoRepository.findById(photoId);

    if (!photo) {
      throw new AppError(HttpStatus.NOT_FOUND, "Event photo not found");
    }

    // 4. Verify photo ownership

    if (
      photo.eventId.toString() !== event._id!.toString() ||
      photo.photographerId.toString() !== photographerId
    ) {
      throw new AppError(HttpStatus.FORBIDDEN, AUTH_MESSAGES.UNAUTHORIZED);
    }

    const resolvedPhotoId = photo._id!.toString();

    // 5. Prevent renewal for completed uploads

    if (photo.uploadStatus === "UPLOADED") {
      return {
        status: "ALREADY_UPLOADED",
        photoId: resolvedPhotoId,
      };
    }

    // 6. Check whether the object already exists in R2

    try {
      await this._r2StorageService.verifyEventObject(
        photo.storageKey,
        photo.fileSize,
        photo.mimeType
      );

      return {
        status: "ALREADY_UPLOADED",
        photoId: resolvedPhotoId,
      };
    } catch (error) {
      // Only renew if R2 explicitly reports
      // that the object does not exist.

      if (
        !(error instanceof AppError) ||
        error.statusCode !== HttpStatus.NOT_FOUND
      ) {
        throw error;
      }
    }

    // 7. Generate a fresh presigned URL

    const upload = await this._r2StorageService.createEventUploadUrl({
      eventId: event._id!.toString(),
      photoId: resolvedPhotoId,
      contentType: photo.mimeType,
      size: photo.fileSize,
    });

    // 8. Ensure the existing storage key is preserved

    if (upload.key !== photo.storageKey) {
      throw new AppError(
        HttpStatus.INTERNAL_SERVER_ERROR,
        "Event photo storage key mismatch"
      );
    }

    // 9. Return renewed upload details

    return {
      status: "UPLOAD_REQUIRED",
      upload: {
        photoId: resolvedPhotoId,
        storageKey: upload.key,
        uploadUrl: upload.uploadUrl,
        expiresIn: upload.expiresIn,
      },
    };
  }

  async getClientEvents(userId: string): Promise<ClientEventSummary[]> {
    const events = await this._eventRepository.findByUserId(userId);

    return await Promise.all(
      events.map(async (event) => {
        const totalPhotos =
          await this._eventPhotoRepository.countUploadedByEventId(
            event._id!.toString()
          );

        return {
          event,
          totalPhotos,
        };
      })
    );
  }

  async getClientEventDetails(
    eventId: string,
    userId: string
  ): Promise<ClientEventDetails> {
    const event = await this._eventRepository.findByIdAndUserId(
      eventId,
      userId
    );

    if (!event) {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.NOT_FOUND);
    }

    const totalPhotos = await this._eventPhotoRepository.countUploadedByEventId(
      event._id!.toString()
    );

    return {
      event,
      totalPhotos,
    };
  }

  async getClientEventPhotos(
    eventId: string,
    userId: string,
    options: ClientEventGalleryOptions
  ): Promise<ClientEventGalleryResult> {
    // 1. Verify event ownership

    const event = await this._eventRepository.findByIdAndUserId(
      eventId,
      userId
    );

    if (!event) {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.NOT_FOUND);
    }

    // 2. Validate pagination parameters

    const limit = options.limit ?? 30;
    const cursor = options.cursor;

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.INVALID_PAGINATION_LIMIT
      );
    }

    if (cursor && !Types.ObjectId.isValid(cursor)) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.INVALID_PAGINATION_CURSOR
      );
    }

    const resolvedEventId = event._id!.toString();

    // 3. Retrieve paginated photos and total count

    const [result, totalPhotos] = await Promise.all([
      this._eventPhotoRepository.findPaginatedByEventId({
        eventId: resolvedEventId,
        limit,
        ...(cursor && { cursor }),
      }),

      this._eventPhotoRepository.countUploadedByEventId(resolvedEventId),
    ]);

    // 4. Attach gallery URLs

    const photos = await this.attachGalleryUrls(result.photos);

    // 5. Return paginated gallery

    return {
      photos,
      nextCursor: result.nextCursor,
      hasMore: result.hasMore,
      totalPhotos,
    };
  }

  async generateClientEventQRCode(
    eventId: string,
    userId: string
  ): Promise<Buffer> {
    if (!eventId) {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.ID_REQUIRED);
    }

    const event = await this._eventRepository.findByIdAndUserId(
      eventId,
      userId
    );

    if (!event) {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.NOT_FOUND);
    }

    const frontendUrl = (process.env.CLIENT_URL ?? "").replace(/\/+$/, "");

    if (!frontendUrl) {
      throw new AppError(
        HttpStatus.INTERNAL_SERVER_ERROR,
        EVENT_MESSAGES.CLIENT_URL_NOT_CONFIGURED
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

  async getClientEventPhotoDownloadUrl(
    eventId: string,
    userId: string,
    photoId: string
  ): Promise<string> {
    // 1. Verify event ownership

    const event = await this._eventRepository.findByIdAndUserId(
      eventId,
      userId
    );

    if (!event) {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.NOT_FOUND);
    }

    // 2. Validate photo ID

    if (!Types.ObjectId.isValid(photoId)) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.INVALID_PHOTO_ID
      );
    }

    // 3. Retrieve the photo

    const photo = await this._eventPhotoRepository.findById(photoId);

    if (!photo) {
      throw new AppError(HttpStatus.NOT_FOUND, EVENT_MESSAGES.PHOTO_NOT_FOUND);
    }

    // 4. Verify photo ownership

    if (photo.eventId.toString() !== event._id!.toString()) {
      throw new AppError(HttpStatus.FORBIDDEN, AUTH_MESSAGES.UNAUTHORIZED);
    }

    // 5. Verify upload status

    if (photo.uploadStatus !== "UPLOADED") {
      throw new AppError(
        HttpStatus.NOT_FOUND,
        EVENT_MESSAGES.PHOTO_NOT_AVAILABLE
      );
    }

    // 6. Return original photo URL

    return await this._r2StorageService.getPublicUrl(photo.storageKey);
  }
}
