const express = require("express");
const asyncHandler = require("../utils/async-handler");
const requireAuth = require("../middleware/auth");
const { validateObjectIds } = require("../utils/object-id");
const draftController = require("../controllers/draft.controller");

const router = express.Router();

router.use(requireAuth);

router.post("/", asyncHandler(draftController.createDraft));
router.delete(
  "/:id",
  validateObjectIds("id"),
  asyncHandler(draftController.deleteDraft)
);

module.exports = router;
