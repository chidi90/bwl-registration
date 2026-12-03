import multer from "multer";

// Check the actual first bytes of the file buffer (magic bytes)
function detectImageExtension(buffer) {
  if (!buffer || buffer.length < 12) {
    return null;
  }

  // JPEG starts with FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }

  // PNG starts with 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP starts with "RIFF" (bytes 0-3) and "WEBP" (bytes 8-11)
  const riff = buffer.toString("ascii", 0, 4);
  const webp = buffer.toString("ascii", 8, 12);
  if (riff === "RIFF" && webp === "WEBP") {
    return "webp";
  }

  // Reject everything else (including SVG, PDF, renamed .txt, GIF, etc.)
  return null;
}

// Create a single-file Multer middleware with a custom size limit in bytes
function createSingleImageUpload(maxBytes) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxBytes,
      files: 1
    }
  });

  return upload.single("image");
}

export const uploadFlierMiddleware = createSingleImageUpload(4 * 1024 * 1024);
export const uploadPhotoMiddleware = createSingleImageUpload(2 * 1024 * 1024);

// Validate that a file exists and passes magic-byte verification
export function validateUploadedImage(file) {
  if (!file || !file.buffer) {
    const error = new Error("Please choose an image first.");
    error.statusCode = 400;
    throw error;
  }

  const ext = detectImageExtension(file.buffer);
  if (!ext) {
    const error = new Error("Please choose a JPG, PNG or WebP image.");
    error.statusCode = 400;
    throw error;
  }

  const mimeTypes = {
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp"
  };

  return {
    ext,
    contentType: mimeTypes[ext]
  };
}