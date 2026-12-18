const mongoose = require("mongoose");

const draftSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    caption: { type: String, default: "", trim: true, maxlength: 300 },
    content: { type: String, default: "", trim: true, maxlength: 5000 },
    img: { type: String, default: "", maxlength: 2048 },
    tags: {
      type: [{ type: String, trim: true, maxlength: 30 }],
      default: [],
      validate: {
        validator: (value) => value.length <= 5,
        message: "A draft can have at most 5 tags.",
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Draft", draftSchema);
