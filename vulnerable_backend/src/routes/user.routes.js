
const express = require("express");
const rateLimit = require("express-rate-limit");
const asyncHandler = require("../utils/async-handler");
const requireAuth = require("../middleware/auth");
const { validateObjectIds } = require("../utils/object-id");
const userController = require("../controllers/user.controller");

const router = express.Router();

// Rate limit specifically for listing users.
const userListLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many user listing requests. Please try again later.",
    },
});

router.use(requireAuth);

const withId = validateObjectIds("id");

// Apply rate limiting only to GET /api/users
router.get(
    "/",
    userListLimiter,
    asyncHandler(userController.listUsers)
);

// "/me" routes must stay above "/:id" routes.
router.get("/me", asyncHandler(userController.getMyProfile));
router.patch("/me", asyncHandler(userController.updateMyProfile));
router.get("/me/data", asyncHandler(userController.getMyData));

router.get("/:id", asyncHandler(userController.getPublicProfile));
router.get("/:id/data", withId, asyncHandler(userController.getUserData));
router.post("/:id/follow", withId, asyncHandler(userController.followUser));
router.delete("/:id/follow", withId, asyncHandler(userController.unfollowUser));

module.exports = router;
