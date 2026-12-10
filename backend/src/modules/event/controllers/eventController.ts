import type { Request, Response } from "express";

import type { IEventService } from "../interfaces/IEventService";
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
}