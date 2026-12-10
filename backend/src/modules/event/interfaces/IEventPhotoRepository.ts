import type { EventPhotoProcessingStatus, EventPhotoUploadStatus, IEventPhoto } from "../../../shared/interfaces/IEventPhoto.js";
import type { IBaseRepository } from "../../../shared/repository/IBaseRepository.js";

export interface IEventPhotoRepository extends IBaseRepository<IEventPhoto> {
  findByEventId(eventId: string): Promise<IEventPhoto[]>;
  findByIds(photoIds: string[]): Promise<IEventPhoto[]>;
  findById(photoId: string): Promise<IEventPhoto | null>;

updateUploadStatus(
  photoId: string,
  status: EventPhotoUploadStatus
): Promise<IEventPhoto | null>;

updateProcessingStatus(
  photoId: string,
  status: EventPhotoProcessingStatus,
  faceCount?: number,
  errorMessage?: string
): Promise<IEventPhoto | null>;
}
