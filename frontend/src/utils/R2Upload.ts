import axios from "axios";

interface R2UploadOptions {
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

const r2Client = axios.create({
  withCredentials: false,
});

export async function uploadToR2(
  uploadUrl: string,
  file: File,
  options: R2UploadOptions = {}
): Promise<void> {
  await r2Client.put(uploadUrl, file, {
    headers: {
      "Content-Type": file.type,
    },

    signal: options.signal,

    onUploadProgress: (event) => {
      const total = event.total ?? file.size;

      if (total <= 0) return;

      const progress = Math.min(
        100,
        Math.round((event.loaded / total) * 100)
      );

      options.onProgress?.(progress);
    },
  });

  options.onProgress?.(100);
}