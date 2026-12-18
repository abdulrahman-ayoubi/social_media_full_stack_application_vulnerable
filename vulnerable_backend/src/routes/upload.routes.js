const express = require("express");
const requireAuth = require("../middleware/auth");
const saveSingleImage = require("../middleware/image-upload");

const router = express.Router();
router.post("/images", requireAuth, saveSingleImage, (req, res) => {
  const publicBase = (process.env.API_PUBLIC_URL || `http://127.0.0.1:${Number(process.env.PORT) || 5000}`).replace(/\/$/, "");
  return res.status(201).json({
    url: `${publicBase}/uploads/${req.uploadedImage.filename}`,
    size: req.uploadedImage.size,
    mimeType: req.uploadedImage.mimeType,
  });
});

module.exports = router;
