import { Types } from "mongoose";
import EventPhoto from "../../../shared/models/eventPhoto.model.js";
import type { EventPhotoProcessingStatus, EventPhotoUploadStatus, IEventPhoto } from "../../../shared/interfaces/IEventPhoto.js";
import { BaseRepository } from "../../../shared/repository/BaseRepository.js";
import type { IEventPhotoRepository } from "../interfaces/IEventPhotoRepository.js";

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
}
