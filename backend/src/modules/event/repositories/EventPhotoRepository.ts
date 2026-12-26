import { Types } from "mongoose";
import EventPhoto from "../../../shared/models/eventPhoto.model.js";
import type { EventPhotoProcessingStatus, EventPhotoUploadStatus, IEventPhoto } from "../../../shared/interfaces/IEventPhoto.js";
import { BaseRepository } from "../../../shared/repository/BaseRepository.js";
import type { EventPhotoPaginationOptions, IEventPhotoRepository, PaginatedEventPhotos } from "../interfaces/IEventPhotoRepository.js";

export class EventPhotoRepository
  extends BaseRepository<IEventPhoto>
  implements IEventPhotoRepository
{
  constructor() {
    super(EventPhoto);
  }

  async findByEventId(eventId: string): Promise<IEventPhoto[]> {
    return await this._model
      .find({ eventId: new Types.ObjectId(eventId) })
      .sort({ createdAt: -1 });
  }

  async findByIds(photoIds: string[]): Promise<IEventPhoto[]> {
    const objectIds = photoIds
      .filter((id) => Types.ObjectId.isValid(id))
      .map((id) => new Types.ObjectId(id));

    if (objectIds.length === 0) {
      return [];
    }

    return await this._model.find({ _id: { $in: objectIds } });
  }

  async findById(photoId: string): Promise<IEventPhoto | null> {
    if (!Types.ObjectId.isValid(photoId)) {
      return null;
    }
  
    return await this._model.findById(photoId);
  }
  
  async updateUploadStatus(
    photoId: string,
    status: EventPhotoUploadStatus
  ): Promise<IEventPhoto | null> {
    return await this._model.findByIdAndUpdate(
      photoId,
      { $set: { uploadStatus: status } },
      { new: true }
    );
  }
  
  async updateProcessingStatus(
    photoId: string,
    status: EventPhotoProcessingStatus,
    faceCount?: number,
    errorMessage?: string
  ): Promise<IEventPhoto | null> {
    const update: Record<string, unknown> = {
      processingStatus: status,
    };
  
    if (faceCount !== undefined) {
      update.faceCount = faceCount;
    }
  
    if (errorMessage !== undefined) {
      update.errorMessage = errorMessage;
    } else if (status !== "FAILED") {
      update.errorMessage = undefined;
    }
  
    return await this._model.findByIdAndUpdate(
      photoId,
      { $set: update },
      { new: true }
    );
  }

  async createMany(
    photos: Partial<IEventPhoto>[]
  ): Promise<void> {
    await this._model.insertMany(photos, {
      ordered: true,
    });
  }

  async findPaginatedByEventId(
    options: EventPhotoPaginationOptions
  ): Promise<PaginatedEventPhotos> {
    const { eventId, cursor, limit } = options;
  
    if (!Types.ObjectId.isValid(eventId)) {
      throw new Error("Invalid event ID");
    }
  
    if (cursor && !Types.ObjectId.isValid(cursor)) {
      throw new Error("Invalid pagination cursor");
    }
  
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new Error("Invalid pagination limit");
    }
  
    const filter = {
      eventId: new Types.ObjectId(eventId),
      uploadStatus: "UPLOADED" as const,
      ...(cursor
        ? {
            _id: {
              $lt: new Types.ObjectId(cursor),
            },
          }
        : {}),
    };
  
    const photos = await EventPhoto.find(filter)
      .sort({ _id: -1 })
      .limit(limit + 1)
      .exec();
  
    const hasMore = photos.length > limit;
  
    if (hasMore) {
      photos.pop();
    }
  
    const nextCursor = hasMore
    ? photos[photos.length - 1]?._id?.toString() ?? null
    : null;
  
    return {
      photos,
      nextCursor,
      hasMore,
    };
  }

  async countUploadedByEventId(
    eventId: string
  ): Promise<number> {
    if (!Types.ObjectId.isValid(eventId)) {
      throw new Error("Invalid event ID");
    }
  
    return EventPhoto.countDocuments({
      eventId: new Types.ObjectId(eventId),
      uploadStatus: "UPLOADED",
    }).exec();
  }

}
