const { z } = require("zod");
const Draft = require("../models/Draft");
const { serializeDraft } = require("../utils/serializers");
const { isLocalImageUrl } = require("../utils/local-media");

const draftSchema = z.object({
  caption: z.string().trim().max(300).optional(),
  content: z.string().trim().max(5000).optional(),
  img: z.string().trim().max(2048).refine(isLocalImageUrl, "Only locally uploaded images are allowed.").optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(5).optional(),
});

async function createDraft(req, res) {
  const parsed = draftSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid draft data.",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const draft = await Draft.create({ ...parsed.data, user: req.user._id });

  return res.status(201).json({
    message: "Draft saved successfully.",
    draft: serializeDraft(draft),
  });
}

async function deleteDraft(req, res) {
  const draft = await Draft.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!draft) {
    return res.status(404).json({ message: "Draft not found." });
  }

  return res.json({ message: "Draft deleted successfully." });
}

module.exports = { createDraft, deleteDraft };
