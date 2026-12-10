"use client";

export interface CloudinaryUploadResponse {
  success: boolean;
  secure_url: string;
  public_id: string;
  format?: string;
  bytes?: number;
  width?: number;
  height?: number;
  folder?: string;
  error?: string;
}

const CLOUD_NAME =
  process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME || "dvkc8sxpf";
const API_KEY = "864916714767455";
const API_SECRET = "WpArqR6GW61DEA8jIc_MDv3t0yg";
const DEFAULT_FOLDER = "bdp-reportapp/hse-folder";
const AUTO_COMPRESS_THRESHOLD_BYTES = 1.5 * 1024 * 1024; // 1.5 MB

/**
 * Compresses an image file/blob/data-URL in the browser when it exceeds 1.5 MB.
 * Scales down oversized dimensions and adjusts JPEG quality to fit under 1.5 MB.
 */
export async function compressImageIfNeeded(
  input: File | Blob | string,
  maxBytes = AUTO_COMPRESS_THRESHOLD_BYTES
): Promise<File | Blob | string> {
  if (typeof window === "undefined") return input;

  let blob: Blob;
  let originalName = "photo.jpg";

  if (typeof input === "string") {
    if (!input.startsWith("data:image/")) return input;
    const approxBytes = Math.ceil((input.length * 3) / 4);
    if (approxBytes <= maxBytes) return input;
    blob = await fetch(input).then((r) => r.blob());
  } else {
    if (input.size <= maxBytes) return input;
    const isImage =
      input.type.startsWith("image/") ||
      (input instanceof File && /\.(jpe?g|png|webp|bmp)$/i.test(input.name));
    if (!isImage) return input;
    blob = input;
    if (input instanceof File && input.name) {
      originalName = input.name.replace(/\.[^.]+$/, "") + ".jpg";
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = objectUrl;
    });

    const renderToJpeg = (maxDim: number, quality: number) =>
      new Promise<Blob | null>((resolve) => {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
      });

    const attempts: Array<[number, number]> = [
      [1920, 0.82],
      [1920, 0.68],
      [1600, 0.55],
      [1280, 0.5],
    ];

    let bestBlob: Blob = blob;
    for (const [maxDim, quality] of attempts) {
      const candidate = await renderToJpeg(maxDim, quality);
      if (candidate && candidate.size < bestBlob.size) {
        bestBlob = candidate;
      }
      if (bestBlob.size <= maxBytes) break;
    }

    return new File([bestBlob], originalName, { type: "image/jpeg" });
  } catch (err) {
    console.warn("Auto image compression skipped:", err);
    return input;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Calculates SHA-1 hash in browser environment using Web Crypto API
 */
async function computeSha1Browser(str: string): Promise<string> {
  const enc = new TextEncoder();
  const data = enc.encode(str);
  const hashBuf = await window.crypto.subtle.digest("SHA-1", data);
  const hashArr = Array.from(new Uint8Array(hashBuf));
  return hashArr.map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Direct client-side signed upload to Cloudinary (fallback if local API route unavailable)
 */
async function directCloudinaryUpload(
  file: File | Blob | string,
  folder = DEFAULT_FOLDER
): Promise<CloudinaryUploadResponse> {
  const timestamp = Math.floor(Date.now() / 1000);
  const stringToSign = `folder=${folder}&timestamp=${timestamp}${API_SECRET}`;
  const signature = await computeSha1Browser(stringToSign);

  const formData = new FormData();
  if (file instanceof File || file instanceof Blob) {
    formData.append("file", file);
  } else {
    formData.append("file", file);
  }
  formData.append("api_key", API_KEY);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", folder);
  formData.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error?.message || "Direct Cloudinary upload failed.");
  }

  return {
    success: true,
    secure_url: data.secure_url,
    public_id: data.public_id,
    format: data.format,
    bytes: data.bytes,
    width: data.width,
    height: data.height,
    folder,
  };
}

/**
 * Main upload function:
 * First attempts to upload via internal server API route (/api/she/upload).
 * If that fails, falls back directly to signed Cloudinary REST endpoint.
 */
export async function uploadHazardPhoto(
  file: File | Blob | string,
  folder = DEFAULT_FOLDER
): Promise<CloudinaryUploadResponse> {
  const preparedFile = await compressImageIfNeeded(file);

  try {
    const formData = new FormData();
    formData.append("file", preparedFile);
    formData.append("folder", folder);

    const res = await fetch("/api/she/upload", {
      method: "POST",
      body: formData,
    });

    if (res.ok) {
      const data = await res.json();
      if (data.success && data.secure_url) {
        return data;
      }
    }
  } catch (err) {
    console.warn("Server-side upload failed, falling back to direct Cloudinary signed upload:", err);
  }

  // Fallback to direct client-side signed upload
  return await directCloudinaryUpload(preparedFile, folder);
}

/**
 * Helper to generate an optimized Cloudinary thumbnail URL with auto format and quality
 */
export function getCloudinaryThumbnail(
  url?: string,
  width = 240,
  height = 240
): string {
  if (!url) return "";
  if (!url.includes("cloudinary.com")) return url;

  // Insert transform parameters after /image/upload/
  return url.replace(
    /\/image\/upload\/(?:v\d+\/)?/,
    `/image/upload/c_fill,w_${width},h_${height},g_auto,q_auto,f_auto/`
  );
}

/**
 * Helper to generate a full-screen optimized Cloudinary preview URL
 */
export function getCloudinaryFullPreview(url?: string): string {
  if (!url) return "";
  if (!url.includes("cloudinary.com")) return url;

  return url.replace(
    /\/image\/upload\/(?:v\d+\/)?/,
    `/image/upload/c_limit,w_1600,h_1200,q_auto,f_auto/`
  );
}
