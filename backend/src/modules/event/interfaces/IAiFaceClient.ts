export interface AiIndexResponse {
  event_id: string;
  photo_id: string;
  faces_detected: number;
  faces_indexed: number;
  already_indexed?: boolean;
}

export interface AiSearchMatch {
  photo_id: string;
  similarity: number;
}

export interface AiSearchResponse {
  event_id: string;
  matches: AiSearchMatch[];
  message?: string;
}

export interface IAiFaceClient {
  indexEventPhoto(
    eventId: string,
    photoId: string,
    imageBuffer: Buffer,
    mimeType: string,
    filename?: string
  ): Promise<AiIndexResponse>;

  searchGuestSelfie(
    eventId: string,
    selfieBuffer: Buffer,
    mimeType: string,
    filename?: string,
    options?: { topK?: number; similarityThreshold?: number }
  ): Promise<AiSearchResponse>;
}
