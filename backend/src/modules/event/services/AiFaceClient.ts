import { AppError } from "../../../shared/errors/AppError.js";
import { HttpStatus } from "../../../shared/enums/HTTP.status.code.js";
import { EVENT_MESSAGES } from "../../../shared/constants/message.constant.js";
import type {
  AiIndexResponse,
  AiSearchResponse,
  IAiFaceClient,
} from "../interfaces/IAiFaceClient.js";

interface AiApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
  detail?: string;
}

export class AiFaceClient implements IAiFaceClient {
  private getBaseUrl(): string {
    return (process.env.AI_SERVICE_URL ?? "http://localhost:8001").replace(
      /\/+$/,
      ""
    );
  }

  private getApiKey(): string {
    const apiKey = process.env.LUMORA_AI_API_KEY;
    if (!apiKey) {
      throw new AppError(
        HttpStatus.INTERNAL_SERVER_ERROR,
        "LUMORA_AI_API_KEY is not configured"
      );
    }
    return apiKey;
  }

  async indexEventPhoto(
    eventId: string,
    photoId: string,
    imageBuffer: Buffer,
    mimeType: string,
    filename = "photo.jpg"
  ): Promise<AiIndexResponse> {
    const formData = new FormData();
    formData.append("photo_id", photoId);
    formData.append(
      "image",
      new Blob([new Uint8Array(imageBuffer)], { type: mimeType }),
      filename
    );

    return await this.postForm<AiIndexResponse>(
      `/events/${encodeURIComponent(eventId)}/index`,
      formData
    );
  }

  async searchGuestSelfie(
    eventId: string,
    selfieBuffer: Buffer,
    mimeType: string,
    filename = "selfie.jpg",
    options: { topK?: number; similarityThreshold?: number } = {}
  ): Promise<AiSearchResponse> {
    const params = new URLSearchParams();
    if (options.topK !== undefined) {
      params.set("top_k", String(options.topK));
    }
    if (options.similarityThreshold !== undefined) {
      params.set("similarity_threshold", String(options.similarityThreshold));
    }

    const query = params.toString();
    const path = `/events/${encodeURIComponent(eventId)}/search${
      query ? `?${query}` : ""
    }`;

    const formData = new FormData();
    formData.append(
      "image",
      new Blob([new Uint8Array(selfieBuffer)], { type: mimeType }),
      filename
    );

    return await this.postForm<AiSearchResponse>(path, formData);
  }

  private async postForm<T>(path: string, body: FormData): Promise<T> {
    const url = `${this.getBaseUrl()}${path}`;
    const apiKey = this.getApiKey();

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "X-API-Key": apiKey,
        },
        body,
      });
    } catch {
      throw new AppError(
        HttpStatus.SERVICE_UNAVAILABLE,
        EVENT_MESSAGES.AI_SERVICE_UNAVAILABLE
      );
    }

    const payload = (await response.json().catch(() => null)) as
      | (AiApiEnvelope<T> & { detail?: string })
      | null;

    if (!response.ok) {
      const detail =
        payload?.detail ||
        payload?.message ||
        EVENT_MESSAGES.AI_SERVICE_UNAVAILABLE;
      throw new AppError(response.status, detail);
    }

    if (!payload?.data) {
      throw new AppError(
        HttpStatus.BAD_GATEWAY,
        EVENT_MESSAGES.AI_SERVICE_UNAVAILABLE
      );
    }

    return payload.data;
  }
}
