import { z } from "zod";

export const createEventSchema = z.object({
  bookingId: z.string().min(1, "Booking ID is required"),
  name: z
    .string()
    .trim()
    .min(1, "Event name is required")
    .max(150, "Event name must be at most 150 characters"),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be at most 1000 characters")
    .optional(),
});

export const createEventPhotoUploadSchema = z.object({
  originalFilename: z.string().trim().min(1, "Original filename is required"),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  fileSize: z.number().int().positive("File size must be greater than 0"),
});

export const createBatchEventPhotoUploadSchema = z.object({
  files: z
    .array(createEventPhotoUploadSchema)
    .min(1, "At least one photo is required")
    .max(50, "A maximum of 50 photos is allowed per batch"),
});

export const completeBatchEventPhotoUploadSchema = z.object({
  photoIds: z
    .array(
      z.string().regex(
        /^[a-fA-F0-9]{24}$/,
        "Invalid photo ID"
      )
    )
    .min(1, "At least one photo ID is required")
    .max(50, "A maximum of 50 photos is allowed per batch"),
});

export const updateEventSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Event name cannot be empty")
      .max(150, "Event name must be at most 150 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, "Description must be at most 1000 characters")
      .optional(),
    status: z
      .enum(["UPCOMING", "ONGOING", "COMPLETED", "CANCELLED"])
      .optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.status !== undefined,
    { message: "At least one field is required to update" }
  );
