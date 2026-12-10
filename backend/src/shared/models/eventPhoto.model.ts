
import { Schema, model } from "mongoose";
import type { IEventPhoto } from "../interfaces/IEventPhoto.js";

const eventPhotoSchema = new Schema<IEventPhoto>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },

    photographerId: {
      type: Schema.Types.ObjectId,
      ref: "Users",
      required: true,
      index: true,
    },

    storageKey: {
      type: String,
      required: true,
      unique: true,
    },

    imageUrl: {
      type: String,
    },

    originalFilename: {
      type: String,
      required: true,
    },

    mimeType: {
      type: String,
      required: true,
      enum: ["image/jpeg", "image/png", "image/webp"],
    },

    fileSize: {
      type: Number,
      required: true,
      min: 1,
    },

    faceCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    uploadStatus: {
      type: String,
      enum: ["PENDING", "UPLOADED"],
      default: "PENDING",
      index: true,
    },

    processingStatus: {
      type: String,
      enum: ["PENDING", "PROCESSING", "INDEXED", "FAILED"],
      default: "PENDING",
      index: true,
    },

    errorMessage: {
      type: String,
    },
  },
  {
    timestamps: true,
  },
);

// Efficient event gallery queries
eventPhotoSchema.index({
  eventId: 1,
  createdAt: -1,
});

// Efficient AI processing queries
eventPhotoSchema.index({
  eventId: 1,
  processingStatus: 1,
});

const EventPhoto = model<IEventPhoto>(
  "EventPhoto",
  eventPhotoSchema,
);

export default EventPhoto;
