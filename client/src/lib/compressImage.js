// Client-side image resizer and JPEG compressor using an offscreen HTML canvas
export async function compressImage(file, maxSidePx) {
  if (!file || !(file instanceof Blob)) {
    return {
      ok: false,
      message: "Please choose an image first."
    };
  }

  // Reject files that are clearly not images before decoding
  if (!file.type || !file.type.startsWith("image/")) {
    return {
      ok: false,
      message: "Please choose a JPG, PNG or WebP image."
    };
  }

  // Explicitly block SVG files on the client too
  if (file.type === "image/svg+xml") {
    return {
      ok: false,
      message: "Please choose a JPG, PNG or WebP image."
    };
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    // Step 1: Load the file into an Image element so the browser decodes its pixels
    const loadedImage = await new Promise(function waitForImageLoad(
      resolve,
      reject
    ) {
      const img = new Image();
      img.onload = function handleLoad() {
        resolve(img);
      };
      img.onerror = function handleError() {
        reject(new Error("Could not decode image."));
      };
      img.src = objectUrl;
    });

    const originalWidth = loadedImage.naturalWidth || loadedImage.width;
    const originalHeight = loadedImage.naturalHeight || loadedImage.height;

    if (!originalWidth || !originalHeight) {
      return {
        ok: false,
        message: "We could not read that image. Please try another file."
      };
    }

    // Step 2: Calculate scaled dimensions so the longest side is at most maxSidePx
    let targetWidth = originalWidth;
    let targetHeight = originalHeight;
    const longestSide = Math.max(originalWidth, originalHeight);

    if (longestSide > maxSidePx) {
      const scale = maxSidePx / longestSide;
      targetWidth = Math.round(originalWidth * scale);
      targetHeight = Math.round(originalHeight * scale);
    }

    // Step 3: Draw the scaled image onto an offscreen canvas with a white background
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return {
        ok: false,
        message: "Your browser could not process that image. Please try another one."
      };
    }

    // Fill white first so transparent PNGs/WebPs do not turn black when saved as JPEG
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(loadedImage, 0, 0, targetWidth, targetHeight);

    // Step 4: Export the canvas pixels as a JPEG Blob at 0.8 quality
    const jpegBlob = await new Promise(function exportCanvasToBlob(resolve) {
      canvas.toBlob(
        function handleBlobReady(blob) {
          resolve(blob);
        },
        "image/jpeg",
        0.8
      );
    });

    if (!jpegBlob) {
      return {
        ok: false,
        message: "We could not prepare that image for upload. Please try a smaller photo."
      };
    }

    return {
      ok: true,
      blob: jpegBlob
    };
  } catch {
    return {
      ok: false,
      message: "We could not read that image. Please choose a valid JPG, PNG or WebP photo."
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}