import type { EventPhotoProcessingStatus, EventPhotoUploadStatus, IEventPhoto } from "../../../shared/interfaces/IEventPhoto.js";
import type { IBaseRepository } from "../../../shared/repository/IBaseRepository.js";

export interface EventPhotoPaginationOptions {
  eventId: string;
  cursor?: string;
  limit: number;
}

export interface PaginatedEventPhotos {
  photos: IEventPhoto[];
  nextCursor: string | null;
  hasMore: boolean;
}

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

createMany(
  photos: Partial<IEventPhoto>[]
): Promise<void>;

findPaginatedByEventId(
  options: EventPhotoPaginationOptions
): Promise<PaginatedEventPhotos>;

countUploadedByEventId(
  eventId: string
): Promise<number>;
}
