const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 101,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    handle: {
      type: String,
      default: "",
      trim: true,
      maxlength: 30,
    },
    bio: {
      type: String,
      default: "",
      maxlength: 500,
    },
    dp: {
      type: String,
      default: "",
      maxlength: 2048,
    },
    website: {
      type: String,
      default: "",
      maxlength: 2048,
    },
    background: {
      type: String,
      default: "",
      maxlength: 2048,
    },
  },
  { timestamps: true }
);


module.exports = mongoose.model("User", userSchema);
