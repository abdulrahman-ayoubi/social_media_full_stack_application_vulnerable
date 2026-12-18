const express = require("express");
const rateLimit = require("express-rate-limit");
const asyncHandler = require("../utils/async-handler");
const requireAuth = require("../middleware/auth");
const authController = require("../controllers/auth.controller");

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many authentication attempts. Try again later." },
});

router.post("/register", authLimiter, asyncHandler(authController.register));
// LAB ONLY: rate limiter intentionally removed to demonstrate brute force.
router.post("/login", asyncHandler(authController.login));
router.get("/me", requireAuth, asyncHandler(authController.me));
router.post("/logout", authController.logout);

module.exports = router;
