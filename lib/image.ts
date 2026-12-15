import {
  ACCEPTED_IMAGE_TYPES,
  MAX_IMAGE_EDGE,
  MAX_UPLOAD_BYTES,
  MIN_IMAGE_EDGE,
} from "./constants";
import type { SourceImage } from "./types";

export function validateImageFile(file: Pick<File, "type" | "size" | "name">): string | null {
  if (!file || file.size === 0) return "That file is empty. Choose a screenshot image.";
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
    return "Unsupported file type. Use a PNG, JPG or WebP screenshot.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return "That image is larger than 15 MB. Resize it and try again.";
  }
  return null;
}

export function fitDimensions(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 0, height: 0 };
  }
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width: Math.round(width), height: Math.round(height) };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The image could not be decoded."));
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.readAsDataURL(blob);
  });
}

async function drawToJpeg(
  img: HTMLImageElement,
  name: string,
  sampleId?: string,
): Promise<SourceImage> {
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (naturalWidth < MIN_IMAGE_EDGE || naturalHeight < MIN_IMAGE_EDGE) {
    throw new Error("That screenshot is too small. Use an image at least 32 × 32 pixels.");
  }

  const target = fitDimensions(naturalWidth, naturalHeight, MAX_IMAGE_EDGE);
  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not create a canvas for this image.");

  // Flatten transparency onto white so the model always sees a screenshot.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, target.width, target.height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("Your browser could not encode this image.");

  return {
    dataUrl: await blobToDataUrl(blob),
    width: target.width,
    height: target.height,
    name,
    ...(sampleId ? { sampleId } : {}),
  };
}

export async function processImageFile(file: File): Promise<SourceImage> {
  const error = validateImageFile(file);
  if (error) throw new Error(error);

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    return await drawToJpeg(img, file.name || "screenshot");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Rasterizes a bundled SVG mockup so it can be sent to the vision model. */
export async function rasterizeSample(url: string, name: string, sampleId?: string): Promise<SourceImage> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load the sample image (${response.status}).`);
  const svgBlob = await response.blob();
  const objectUrl = URL.createObjectURL(
    new Blob([await svgBlob.text()], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const img = await loadImageElement(objectUrl);
    return await drawToJpeg(img, name, sampleId);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
