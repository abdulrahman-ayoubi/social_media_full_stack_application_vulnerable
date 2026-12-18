const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 32 * 1024;
const UPLOAD_DIR = path.resolve(__dirname, "../../uploads");

function detectImage(buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: "image/png", extension: ".png" };
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", extension: ".jpg" };
  }
  if (buffer.length >= 6) {
    const signature = buffer.subarray(0, 6).toString("ascii");
    if (signature === "GIF87a" || signature === "GIF89a") {
      return { mime: "image/gif", extension: ".gif" };
    }
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mime: "image/webp", extension: ".webp" };
  }
  return null;
}

function badRequest(res, message, status = 400) {
  return res.status(status).json({ message });
}

// This endpoint deliberately accepts one image field only. Keeping the parser
// narrow avoids adding a runtime dependency and makes the local upload path
// work without contacting any third-party upload service.
async function saveSingleImage(req, res, next) {
  const contentType = req.get("Content-Type") || "";
  const typeMatch = contentType.match(/^multipart\/form-data\s*;\s*boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!typeMatch) {
    return badRequest(res, "Expected multipart/form-data with one image field.");
  }

  const boundary = (typeMatch[1] || typeMatch[2] || "").trim();
  if (!/^[0-9A-Za-z'()+_,\-./:=?]{1,70}$/.test(boundary)) {
    return badRequest(res, "Invalid upload boundary.");
  }

  const contentLength = Number(req.get("Content-Length") || 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    req.resume();
    return badRequest(res, "Image is too large. Maximum size is 5 MB.", 413);
  }

  try {
    const chunks = [];
    let totalBytes = 0;
    let tooLarge = false;

    for await (const chunk of req) {
      totalBytes += chunk.length;
      if (totalBytes > MAX_REQUEST_BYTES) {
        tooLarge = true;
        chunks.length = 0;
      } else if (!tooLarge) {
        chunks.push(chunk);
      }
    }

    if (tooLarge) {
      return badRequest(res, "Image is too large. Maximum size is 5 MB.", 413);
    }

    const body = Buffer.concat(chunks, totalBytes);
    const opening = Buffer.from(`--${boundary}\r\n`);
    if (body.length <= opening.length || !body.subarray(0, opening.length).equals(opening)) {
      return badRequest(res, "Invalid image upload body.");
    }

    const headerSeparator = Buffer.from("\r\n\r\n");
    const headerEnd = body.indexOf(headerSeparator, opening.length);
    if (headerEnd < 0 || headerEnd - opening.length > 8192) {
      return badRequest(res, "Invalid image upload headers.");
    }

    const headers = body.subarray(opening.length, headerEnd).toString("latin1");
    const dispositionLine = headers.split("\r\n").find((line) => /^content-disposition:/i.test(line));
    if (!dispositionLine) {
      return badRequest(res, "Image field is missing.");
    }

    const fieldName = dispositionLine.match(/(?:^|;)\s*name="([^"]+)"/i)?.[1];
    const originalName = dispositionLine.match(/(?:^|;)\s*filename="([^"]*)"/i)?.[1];
    if (fieldName !== "image" || originalName === undefined) {
      return badRequest(res, "Upload exactly one file using the image field.");
    }

    const fileStart = headerEnd + headerSeparator.length;
    const closing = Buffer.from(`\r\n--${boundary}--`);
    const fileEnd = body.lastIndexOf(closing);
    if (fileEnd <= fileStart) {
      return badRequest(res, "Image file is empty or upload is incomplete.");
    }

    const afterClosing = body.subarray(fileEnd + closing.length);
    if (afterClosing.length !== 0 && !afterClosing.equals(Buffer.from("\r\n"))) {
      return badRequest(res, "Unexpected data after image upload.");
    }

    // More than one delimiter means extra multipart fields (or a boundary
    // collision inside the file); reject rather than guessing how to parse it.
    const delimiter = Buffer.from(`\r\n--${boundary}`);
    if (body.indexOf(delimiter, fileStart) !== fileEnd) {
      return badRequest(res, "Only one image file is allowed.");
    }

    const image = body.subarray(fileStart, fileEnd);
    if (image.length > MAX_IMAGE_BYTES) {
      return badRequest(res, "Image is too large. Maximum size is 5 MB.", 413);
    }

    const detected = detectImage(image);
    if (!detected) {
      return badRequest(res, "Unsupported image. Use JPG, PNG, GIF or WEBP.", 415);
    }

    await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
    const filename = `${crypto.randomBytes(18).toString("hex")}${detected.extension}`;
    const filePath = path.join(UPLOAD_DIR, filename);
    await fs.promises.writeFile(filePath, image, { flag: "wx", mode: 0o644 });

    req.uploadedImage = {
      filename,
      mimeType: detected.mime,
      size: image.length,
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = saveSingleImage;
