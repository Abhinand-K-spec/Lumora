import type { Request, Response } from "express";

import type { CompleteEventPhotoBatchInput, CreateEventPhotoBatchUploadInput, IEventService } from "../interfaces/IEventService";
import type { CreateEventDTO,UpdateEventDTO } from "../dtos/createEventDto";

import { sendSuccess } from "../../../shared/utils/response.utils";
import { AppError } from "../../../shared/errors/AppError";
import { HttpStatus } from "../../../shared/enums/HTTP.status.code";
import { AUTH_MESSAGES, EVENT_MESSAGES } from "../../../shared/constants/message.constant";

export class EventController {
  constructor(private readonly _eventService: IEventService) {}

  async createEvent(req: Request, res: Response): Promise<void> {
    const photographerId = req.user?.id;

    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }

    const data = req.body as CreateEventDTO;

    const event = await this._eventService.createEvent(
      photographerId,
      data
    );

    sendSuccess(res, { event }, EVENT_MESSAGES.EVENT_CREATED);
  }

  async getPhotographerEvents(
    req: Request,
    res: Response
  ): Promise<void> {
    const photographerId = req.user?.id;

    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }

    const events =
      await this._eventService.getPhotographerEvents(photographerId);

    sendSuccess(res, { events },EVENT_MESSAGES.EVENTS_FETCHED);
  }

  async getEventById(req: Request, res: Response): Promise<void> {
    const photographerId = req.user?.id;
    const eventId = req.params.eventId?.toString();

    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }

    if (!eventId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ID_REQUIRED
      );
    }

    const event = await this._eventService.getEventById(
      eventId,
      photographerId
    );

    sendSuccess(res, { event }, EVENT_MESSAGES.EVENTS_FETCHED);
  }

  async getEventByBookingId(req: Request, res: Response): Promise<void> {
    const photographerId = req.user?.id;
    const bookingId = req.params.bookingId?.toString();

    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }

    if (!bookingId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ID_REQUIRED
      );
    }

    const event = await this._eventService.getEventByBookingId(
      bookingId,
      photographerId
    );

    sendSuccess(res, { event }, EVENT_MESSAGES.EVENTS_FETCHED);
  }

  async getPublicEvent(req: Request, res: Response): Promise<void> {
    const publicId = req.params.publicId?.toString();

    if (!publicId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
       EVENT_MESSAGES.ID_REQUIRED
      );
    }

    const event = await this._eventService.getPublicEvent(publicId);

    sendSuccess(res, { event }, EVENT_MESSAGES.PUBLIC_EVENT_FETCHED);
  }

  async updateEvent(req: Request, res: Response): Promise<void> {
    const photographerId = req.user?.id;
    const eventId = req.params.eventId?.toString();

    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }

    if (!eventId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ID_REQUIRED
      );
    }

    const data = req.body as UpdateEventDTO;

    const updatedEvent = await this._eventService.updateEvent(
      eventId,
      photographerId,
      data
    );

    sendSuccess(
      res,
      { updatedEvent },
      EVENT_MESSAGES.EVENT_UPDATED
    );
  }

  async generateEventQRCode(
    req: Request,
    res: Response
  ): Promise<void> {
    const photographerId = req.user?.id;
    const eventId = req.params.eventId?.toString();
  
    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    if (!eventId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ID_REQUIRED
      );
    }
  
    const qrCode = await this._eventService.generateQRCode(
      eventId,
      photographerId
    );
  
    res.set({
      "Content-Type": "image/png",
      "Content-Disposition": 'inline; filename="event-qr.png"',
    });

    res.send(qrCode);
  }

  async createEventPhotoUpload(req: Request, res: Response): Promise<void> {
    const photographerId = req.user?.id;
    const eventId = req.params.eventId?.toString();

    if (!photographerId) {
      throw new AppError(HttpStatus.UNAUTHORIZED, AUTH_MESSAGES.UNAUTHORIZED);
    }

    if (!eventId) {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.ID_REQUIRED);
    }

    const result = await this._eventService.createEventPhotoUpload(
      eventId,
      photographerId,
      req.body
    );

    sendSuccess(
      res,
      result,
      "Event photo upload URL created successfully",
      HttpStatus.CREATED
    );
  }

  async completeEventPhotoUpload(req: Request, res: Response): Promise<void> {
    const photographerId = req.user?.id;
    const eventId = req.params.eventId?.toString();
    const photoId = req.params.photoId?.toString();

    if (!photographerId) {
      throw new AppError(HttpStatus.UNAUTHORIZED, AUTH_MESSAGES.UNAUTHORIZED);
    }

    if (!eventId || !photoId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        "Event ID and photo ID are required"
      );
    }

    const result = await this._eventService.completeEventPhotoUpload(
      eventId,
      photographerId,
      photoId
    );

    sendSuccess(res, result, "Event photo uploaded successfully", HttpStatus.OK);
  }

  async getEventPhotos(req: Request, res: Response): Promise<void> {
    const photographerId = req.user?.id;
    const eventId = req.params.eventId?.toString();

    if (!photographerId) {
      throw new AppError(HttpStatus.UNAUTHORIZED, AUTH_MESSAGES.UNAUTHORIZED);
    }

    if (!eventId) {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.ID_REQUIRED);
    }

    const photos = await this._eventService.getEventPhotos(
      eventId,
      photographerId
    );

    sendSuccess(res, { photos }, EVENT_MESSAGES.PHOTOS_FETCHED);
  }

  async getPublicEventPhotos(req: Request, res: Response): Promise<void> {
    const publicId = req.params.publicId?.toString();

    if (!publicId) {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.ID_REQUIRED);
    }

    const photos = await this._eventService.getPublicEventPhotos(publicId);

    sendSuccess(res, { photos }, EVENT_MESSAGES.PHOTOS_FETCHED);
  }

  async findGuestPhotos(req: Request, res: Response): Promise<void> {
    const publicId = req.params.publicId?.toString();

    if (!publicId) {
      throw new AppError(HttpStatus.BAD_REQUEST, EVENT_MESSAGES.ID_REQUIRED);
    }

    if (!req.file) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.SELFIE_REQUIRED
      );
    }

    const result = await this._eventService.findGuestPhotos(
      publicId,
      req.file
    );

    sendSuccess(res, result, EVENT_MESSAGES.GUEST_SEARCH_COMPLETED);
  }

  async createBatchEventPhotoUpload(
    req: Request,
    res: Response
  ): Promise<void> {
    const photographerId = req.user?.id;
  
    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    const eventId = req.params.eventId as string;
  
    const data = req.body as CreateEventPhotoBatchUploadInput;
  
    const result =
      await this._eventService.createBatchEventPhotoUpload(
        eventId,
        photographerId,
        data
      );
  
    sendSuccess(
      res,
      result,
      "Event photo upload URLs created successfully",
      HttpStatus.CREATED
    );
  }

  async completeBatchEventPhotoUpload(
    req: Request,
    res: Response
  ): Promise<void> {
    const photographerId = req.user?.id;
  
    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    const eventId = req.params.eventId as string;
  
    const data = req.body as CompleteEventPhotoBatchInput;
  
    const result =
      await this._eventService.completeBatchEventPhotoUpload(
        eventId,
        photographerId,
        data
      );
  
    sendSuccess(
      res,
      result,
      "Batch photo completion processed successfully",
      HttpStatus.OK
    );
  }

  async renewEventPhotoUploadUrl(
    req: Request,
    res: Response
  ): Promise<void> {
    const photographerId = req.user?.id;
  
    if (!photographerId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    const eventId = req.params.eventId as string;
    const photoId = req.params.photoId as string;
  
    const result =
      await this._eventService.renewEventPhotoUploadUrl(
        eventId,
        photographerId,
        photoId
      );
  
    sendSuccess(
      res,
      result,
      result.status === "ALREADY_UPLOADED"
        ? "Event photo already uploaded"
        : "Upload URL renewed successfully",
      HttpStatus.OK
    );
  }

  async getClientEvents(
    req: Request,
    res: Response
  ): Promise<void> {
    const userId = req.user?.id;
  
    if (!userId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    const events =
      await this._eventService.getClientEvents(userId);
  
    sendSuccess(
      res,
      { events },
      EVENT_MESSAGES.CLIENT_EVENTS_FETCHED
    );
  }

  async getClientEventDetails(
    req: Request,
    res: Response
  ): Promise<void> {
    const userId = req.user?.id;
    const eventId = req.params.eventId?.toString();
  
    if (!userId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    if (!eventId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ID_REQUIRED
      );
    }
  
    const result =
      await this._eventService.getClientEventDetails(
        eventId,
        userId
      );
  
    sendSuccess(
      res,
      result,
      EVENT_MESSAGES.CLIENT_EVENT_FETCHED
    );
  }


  async getClientEventPhotos(
    req: Request,
    res: Response
  ): Promise<void> {
    const userId = req.user?.id;
    const eventId = req.params.eventId?.toString();
  
    if (!userId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    if (!eventId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ID_REQUIRED
      );
    }
  
    const { cursor, limit } = req.query;
  
    if (
      cursor !== undefined &&
      (typeof cursor !== "string" || !cursor.trim())
    ) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.INVALID_PAGINATION_CURSOR
      );
    }
  
    if (
      limit !== undefined &&
      (typeof limit !== "string" || !/^\d+$/.test(limit))
    ) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.INVALID_PAGINATION_LIMIT
      );
    }
  
    const result =
      await this._eventService.getClientEventPhotos(
        eventId,
        userId,
        {
          ...(cursor !== undefined && { cursor }),
          ...(limit !== undefined && {
            limit: Number(limit),
          }),
        }
      );
  
    res.set("Cache-Control", "private, no-store");
  
    sendSuccess(
      res,
      result,
      EVENT_MESSAGES.CLIENT_EVENT_PHOTOS_FETCHED
    );
  }

  async generateClientEventQRCode(
    req: Request,
    res: Response
  ): Promise<void> {
    const userId = req.user?.id;
    const eventId = req.params.eventId?.toString();
  
    if (!userId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    if (!eventId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ID_REQUIRED
      );
    }
  
    const qrCode =
      await this._eventService.generateClientEventQRCode(
        eventId,
        userId
      );
  
    res.set({
      "Content-Type": "image/png",
      "Content-Disposition": 'inline; filename="event-qr.png"',
      "Cache-Control": "private, no-store",
    });
  
    res.send(qrCode);
  }


  async getClientEventPhotoDownloadUrl(
    req: Request,
    res: Response
  ): Promise<void> {
    const userId = req.user?.id;
    const eventId = req.params.eventId?.toString();
    const photoId = req.params.photoId?.toString();
  
    if (!userId) {
      throw new AppError(
        HttpStatus.UNAUTHORIZED,
        AUTH_MESSAGES.UNAUTHORIZED
      );
    }
  
    if (!eventId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.ID_REQUIRED
      );
    }
  
    if (!photoId) {
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        EVENT_MESSAGES.INVALID_PHOTO_ID
      );
    }
  
    const downloadUrl =
      await this._eventService.getClientEventPhotoDownloadUrl(
        eventId,
        userId,
        photoId
      );
  
    res.set("Cache-Control", "private, no-store");
  
    sendSuccess(
      res,
      { downloadUrl },
      EVENT_MESSAGES.PHOTO_DOWNLOAD_URL_GENERATED
    );
  }
  
}