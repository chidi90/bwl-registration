// Import our standard error response helper
import multer from "multer";
import { sendError } from "../lib/errors.js";

// Handle requests to routes that do not exist (404 Not Found)
export function notFoundHandler(req, res) {
  sendError(res, 404, "The requested resource could not be found.");
}

// Catch upload and unexpected server errors, log privately, and send a safe message
export function globalErrorHandler(err, req, res, next) {
  // If a response was already started, hand off to Express's default handler
  if (res.headersSent) {
    return next(err);
  }

  // Handle Multer upload errors with friendly user messages
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return sendError(
        res,
        400,
        "That image is too large. Please choose a smaller one (flier up to 4MB, photo up to 2MB)."
      );
    }

    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      return sendError(res, 400, "Please choose an image first.");
    }

    return sendError(res, 400, "Please choose a JPG, PNG or WebP image.");
  }

  // Handle custom validation errors thrown by imageUpload.js (missing file or wrong magic bytes)
  if (err && err.statusCode === 400) {
    return sendError(res, 400, err.message);
  }

  console.error("Unexpected server error:", err);
  return sendError(
    res,
    500,
    "Something went wrong on our side. Please try again."
  );
}