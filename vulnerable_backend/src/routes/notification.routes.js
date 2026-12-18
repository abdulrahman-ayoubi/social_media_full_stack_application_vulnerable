const express = require("express");
const asyncHandler = require("../utils/async-handler");
const requireAuth = require("../middleware/auth");
const notificationController = require("../controllers/notification.controller");

const router = express.Router();

router.use(requireAuth);

router.delete("/", asyncHandler(notificationController.clearNotifications));

module.exports = router;
