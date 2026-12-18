const { z } = require("zod");
const User = require("../models/User");
const Post = require("../models/Post");
const Follow = require("../models/Follow");
const Bookmark = require("../models/Bookmark");
const Draft = require("../models/Draft");
const Notification = require("../models/Notification");
const { isLocalImageUrl } = require("../utils/local-media");
const {
  serializeDraft,
  serializeProfile,
} = require("../utils/serializers");

const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(50).optional(),
  lastName: z.string().trim().min(1).max(50).optional(),
  handle: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(500).optional(),
  website: z.string().trim().max(2048).optional(),
  dp: z.string().trim().max(2048).refine(isLocalImageUrl, "Only locally uploaded images are allowed.").optional(),
  background: z.string().trim().max(2048).refine(isLocalImageUrl, "Only locally uploaded images are allowed.").optional(),
}).strict();

function formatUser(user) {
  return serializeProfile(user);
}

async function getMyProfile(req, res) {
  const user = await User.findById(req.user._id);

  if (!user) {
    return res.status(404).json({ message: "User not found." });
  }

  return res.json({ user: formatUser(user) });
}

async function updateMyProfile(req, res) {
  const parsed = profileSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid profile data.",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const updates = parsed.data;

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      message: "No profile fields provided.",
    });
  }

  const user = await User.findById(req.user._id);

  if (!user) {
    return res.status(404).json({ message: "User not found." });
  }

  Object.assign(user, updates);

  if (updates.firstName !== undefined ||
      updates.lastName !== undefined) {
    user.fullName = `${user.firstName} ${user.lastName}`;
  }

  await user.save();

  return res.json({
    message: "Profile updated successfully.",
    user: formatUser(user),
  });
}

async function getPublicProfile(req, res) {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ message: "Invalid user ID." });
  }

  const user = await User.findById(req.params.id);

  if (!user) {
    return res.status(404).json({ message: "User not found." });
  }

  return res.json({ user: formatUser(user) });
}

// Compact list of every user (name, handle, picture). The client uses it to
// show authors of posts and comments, and for follow suggestions.
async function listUsers(req, res) {
  const users = await User.find({})
    .select("fullName handle dp")
    .sort({ createdAt: 1 })
    .lean();

  return res.json({
    users: users.map((user) => ({
      userID: user._id.toString(),
      fullName: user.fullName,
      handle: user.handle,
      dp: user.dp,
    })),
  });
}

async function followIds(userId) {
  const [following, followers] = await Promise.all([
    Follow.find({ follower: userId }).distinct("following"),
    Follow.find({ following: userId }).distinct("follower"),
  ]);

  return {
    following: following.map(String),
    followers: followers.map(String),
  };
}

// Everything the signed-in user needs about themselves in one request.
async function getMyData(req, res) {
  const me = req.user._id;

  const [user, postIDs, likedPostIDs, bookmarkIDs, drafts, notifications, follows] =
    await Promise.all([
      User.findById(me),
      Post.find({ author: me }).distinct("_id"),
      Post.find({ likedBy: me }).distinct("_id"),
      Bookmark.find({ user: me }).distinct("post"),
      Draft.find({ user: me }).sort({ createdAt: 1 }).lean(),
      Notification.find({ user: me }).sort({ createdAt: 1 }).lean(),
      followIds(me),
    ]);

  if (!user) {
    return res.status(404).json({ message: "User not found." });
  }

  return res.json({
    profile: serializeProfile(user, { includeEmail: true }),
    postIDs: postIDs.map(String),
    likedPostIDs: likedPostIDs.map(String),
    bookmarkIDs: bookmarkIDs.map(String),
    following: follows.following,
    followers: follows.followers,
    drafts: drafts.map(serializeDraft),
    notifications: notifications.map((item) => ({
      type: item.type,
      userID: item.from.toString(),
    })),
  });
}

// Public view of another user: profile, visible posts and follow lists.
// Private data (email, likes, bookmarks, drafts, notifications) is never
// included.
async function getUserData(req, res) {
  const user = await User.findById(req.params.id);

  if (!user) {
    return res.status(404).json({ message: "User not found." });
  }

  const isSelf = user._id.equals(req.user._id);
  const postFilter = isSelf
    ? { author: user._id }
    : { author: user._id, archive: false };

  const [postIDs, follows] = await Promise.all([
    Post.find(postFilter).distinct("_id"),
    followIds(user._id),
  ]);

  return res.json({
    profile: serializeProfile(user),
    postIDs: postIDs.map(String),
    following: follows.following,
    followers: follows.followers,
  });
}

async function recordNotification(recipient, from, type) {
  try {
    await Notification.updateOne(
      { user: recipient, from, type },
      { $setOnInsert: { user: recipient, from, type } },
      { upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
}

async function followUser(req, res) {
  const me = req.user._id;
  const targetId = req.params.id;

  if (me.equals(targetId)) {
    return res.status(400).json({ message: "You cannot follow yourself." });
  }

  const target = await User.exists({ _id: targetId });

  if (!target) {
    return res.status(404).json({ message: "User not found." });
  }

  let created = false;

  try {
    const result = await Follow.updateOne(
      { follower: me, following: targetId },
      { $setOnInsert: { follower: me, following: targetId } },
      { upsert: true }
    );
    created = result.upsertedCount > 0;
  } catch (error) {
    // A concurrent identical request already created it.
    if (error.code !== 11000) throw error;
  }

  if (created) {
    await recordNotification(targetId, me, "follow");
  }

  return res.json({ following: true });
}

async function unfollowUser(req, res) {
  const me = req.user._id;
  const targetId = req.params.id;

  const result = await Follow.deleteOne({ follower: me, following: targetId });

  if (result.deletedCount > 0) {
    await recordNotification(targetId, me, "unfollow");
  }

  return res.json({ following: false });
}

module.exports = {
  getMyProfile,
  updateMyProfile,
  getPublicProfile,
  listUsers,
  getMyData,
  getUserData,
  followUser,
  unfollowUser,
};
