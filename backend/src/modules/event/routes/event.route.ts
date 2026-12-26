import { Router } from "express";



import { authenticate } from "../../../shared/middlewares/auth.middleware.js";
import { uploadEventPhoto } from "../../../shared/middlewares/upload.middleware.js";
import { validate } from "../../../shared/middlewares/validation.middleware.js";
import {
  completeBatchEventPhotoUploadSchema,
  createBatchEventPhotoUploadSchema,
  createEventPhotoUploadSchema,
  createEventSchema,
  updateEventSchema,
} from "../../../shared/validators/event.validator.js";
import { EventRepository } from "../repositories/EventRepository.js";
import { EventPhotoRepository } from "../repositories/EventPhotoRepository.js";
import { BookingRepository } from "../../booking/repositories/BookingRepository.js";
import { PaymentRepository } from "../../payment/repositories/PaymentRepository.js";
import { r2StorageService } from "../../../shared/services/R2StorageService.js";
import { AiFaceClient } from "../services/AiFaceClient.js";
import { EventService } from "../services/EventService.js";
import { EventController } from "../controllers/eventController.js";

const router = Router();

// Dependency injection
const eventRepository = new EventRepository();
const eventPhotoRepository = new EventPhotoRepository();
const bookingRepository = new BookingRepository();
const paymentRepository = new PaymentRepository();
const aiFaceClient = new AiFaceClient();

const eventService = new EventService(
  eventRepository,
  bookingRepository,
  paymentRepository,
  eventPhotoRepository,
  aiFaceClient,
  r2StorageService
);

const eventController = new EventController(eventService);

// Public routes — guests can access event details & face search without logging in
router.get(
  "/public/:publicId",
  eventController.getPublicEvent.bind(eventController)
);

router.get(
  "/public/:publicId/photos",
  eventController.getPublicEventPhotos.bind(eventController)
);

router.post(
  "/public/:publicId/find-my-photos",
  uploadEventPhoto.single("image"),
  eventController.findGuestPhotos.bind(eventController)
);

router.post(
  "/",
  authenticate,
  validate(createEventSchema),
  eventController.createEvent.bind(eventController)
);

router.get(
  "/photographer",
  authenticate,
  eventController.getPhotographerEvents.bind(eventController)
);

router.get(
  "/booking/:bookingId",
  authenticate,
  eventController.getEventByBookingId.bind(eventController)
);

// Client event routes

router.get(
  "/client",
  authenticate,
  eventController.getClientEvents.bind(eventController)
);

router.get(
  "/client/:eventId",
  authenticate,
  eventController.getClientEventDetails.bind(eventController)
);

router.get(
  "/client/:eventId/photos",
  authenticate,
  eventController.getClientEventPhotos.bind(eventController)
);

router.get(
  "/client/:eventId/qr",
  authenticate,
  eventController.generateClientEventQRCode.bind(eventController)
);

router.get(
  "/client/:eventId/photos/:photoId/download",
  authenticate,
  eventController.getClientEventPhotoDownloadUrl.bind(eventController)
);

router.get(
  "/:eventId",
  authenticate,
  eventController.getEventById.bind(eventController)
);

router.patch(
  "/:eventId",
  authenticate,
  validate(updateEventSchema),
  eventController.updateEvent.bind(eventController)
);

router.get(
    '/:eventId/qr',
    authenticate,
    eventController.generateEventQRCode.bind(eventController)
);

router.get(
  "/:eventId/photos",
  authenticate,
  eventController.getEventPhotos.bind(eventController)
);

router.post(
  "/:eventId/photos/upload-url",
  authenticate,
  validate(createEventPhotoUploadSchema),
  eventController.createEventPhotoUpload.bind(eventController)
);

router.post(
  "/:eventId/photos/:photoId/complete",
  authenticate,
  eventController.completeEventPhotoUpload.bind(eventController)
);

router.post(
  "/:eventId/photos/upload-urls",
  authenticate,
  validate(createBatchEventPhotoUploadSchema),
  eventController.createBatchEventPhotoUpload.bind(eventController)
);

router.post(
  "/:eventId/photos/complete-batch",
  authenticate,
  validate(completeBatchEventPhotoUploadSchema),
  eventController.completeBatchEventPhotoUpload.bind(eventController)
);

router.post(
  "/:eventId/photos/:photoId/renew-upload-url",
  authenticate,
  eventController.renewEventPhotoUploadUrl.bind(
    eventController
  )
);



export default router;