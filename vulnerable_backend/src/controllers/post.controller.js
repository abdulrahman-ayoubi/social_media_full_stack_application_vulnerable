const { z } = require("zod");
const Post = require("../models/Post");
const Bookmark = require("../models/Bookmark");
const { serializePost } = require("../utils/serializers");
const { isObjectId } = require("../utils/object-id");
const { isLocalImageUrl } = require("../utils/local-media");

const tagsSchema = z.array(z.string().trim().min(1).max(30)).max(5);

const createPostSchema = z.object({
  caption: z.string().trim().min(1).max(300),
  content: z.string().trim().min(1).max(5000),
  img: z.string().trim().max(2048).refine(isLocalImageUrl, "Only locally uploaded images are allowed.").optional(),
  tags: tagsSchema.optional(),
});

const updatePostSchema = createPostSchema.partial().strict();

const commentSchema = z.object({
  commentText: z.string().trim().min(1).max(1000),
});

const listQuerySchema = z.object({
  sortBy: z.enum(["time", "likes"]).default("time"),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  offset: z.coerce.number().int().min(0).default(0),
  author: z.string().optional(),
  archived: z.enum(["true", "false"]).optional(),
  tag: z.string().trim().min(1).max(30).optional(),
  bookmarked: z.enum(["true", "false"]).optional(),
});

// A post is visible to everybody unless it is archived; archived posts are
// visible only to their author.
function visibleTo(userId) {
  return { $or: [{ archive: false }, { author: userId }] };
}

async function listPosts(req, res) {
  const parsed = listQuerySchema.safeParse(req.query);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid query.",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const { sortBy, limit, offset, author, archived, tag, bookmarked } =
    parsed.data;
  const me = req.user._id;
  const conditions = [];

  if (author !== undefined) {
    if (!isObjectId(author)) {
      return res.status(400).json({ message: "Invalid author." });
    }
    conditions.push({ author });
  }

  if (archived === "true") {
    // Only the owner may list archived posts.
    conditions.push({ archive: true, author: me });
  } else if (archived === "false") {
    conditions.push({ archive: false });
  } else {
    conditions.push(visibleTo(me));
  }

  if (tag !== undefined) {
    conditions.push({ tags: tag });
  }

  if (bookmarked === "true") {
    const bookmarkedIds = await Bookmark.find({ user: me }).distinct("post");
    conditions.push({ _id: { $in: bookmarkedIds } });
  }

  const sort =
    sortBy === "likes" ? { likesCount: -1, _id: -1 } : { createdAt: -1, _id: -1 };

  const rows = await Post.find({ $and: conditions })
    .select("-likedBy")
    .sort(sort)
    .skip(offset)
    .limit(limit + 1)
    .lean();

  const hasMore = rows.length > limit;
  const posts = rows.slice(0, limit).map(serializePost);

  return res.json({
    posts,
    nextOffset: offset + posts.length,
    hasMore,
  });
}

async function createPost(req, res) {
  const parsed = createPostSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid post data.",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const post = await Post.create({ ...parsed.data, author: req.user._id });

  return res.status(201).json({
    message: "Post created successfully.",
    post: serializePost(post.toObject()),
  });
}

async function updatePost(req, res) {
  const parsed = updatePostSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid post data.",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  if (Object.keys(parsed.data).length === 0) {
    return res.status(400).json({ message: "No post fields provided." });
  }

  // LAB ONLY: missing ownership condition creates an IDOR vulnerability.
  const post = await Post.findOneAndUpdate(
    { _id: req.params.id },
    { $set: parsed.data },
    { new: true, runValidators: true }
  )
    .select("-likedBy")
    .lean();

  if (!post) {
    return res.status(404).json({ message: "Post not found." });
  }

  return res.json({
    message: "Post updated successfully.",
    post: serializePost(post),
  });
}

async function deletePost(req, res) {
  // LAB ONLY: missing ownership condition lets any signed-in user delete any post by ID.
  const post = await Post.findOneAndDelete({ _id: req.params.id });

  if (!post) {
    return res.status(404).json({ message: "Post not found." });
  }

  await Bookmark.deleteMany({ post: post._id });

  return res.json({ message: "Post deleted successfully." });
}

async function setArchive(req, res, archive) {
  const result = await Post.updateOne(
    { _id: req.params.id, author: req.user._id },
    { $set: { archive } }
  );

  if (result.matchedCount === 0) {
    return res.status(404).json({ message: "Post not found." });
  }

  return res.json({
    message: archive ? "Post archived." : "Post unarchived.",
    archive,
  });
}

const archivePost = (req, res) => setArchive(req, res, true);
const unarchivePost = (req, res) => setArchive(req, res, false);

async function addComment(req, res) {
  const parsed = commentSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid comment.",
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const post = await Post.findOneAndUpdate(
    { _id: req.params.id, ...visibleTo(req.user._id) },
    {
      $push: {
        comments: { commenter: req.user._id, text: parsed.data.commentText },
      },
    },
    { new: true }
  )
    .select("comments")
    .lean();

  if (!post) {
    return res.status(404).json({ message: "Post not found." });
  }

  const created = post.comments[post.comments.length - 1];

  return res.status(201).json({
    message: "Comment added successfully.",
    commentID: created._id.toString(),
  });
}

// Likes are idempotent: liking twice (or unliking something not liked) never
// changes the counter, so the count always equals likedBy.length.
async function likePost(req, res) {
  const me = req.user._id;
  const updated = await Post.findOneAndUpdate(
    { _id: req.params.id, likedBy: { $ne: me }, ...visibleTo(me) },
    { $addToSet: { likedBy: me }, $inc: { likesCount: 1 } },
    { new: true }
  )
    .select("likesCount")
    .lean();

  if (updated) {
    return res.json({ liked: true, likes: updated.likesCount });
  }

  const existing = await Post.findOne({ _id: req.params.id, ...visibleTo(me) })
    .select("likesCount")
    .lean();

  if (!existing) {
    return res.status(404).json({ message: "Post not found." });
  }

  return res.json({ liked: true, likes: existing.likesCount });
}

async function unlikePost(req, res) {
  const me = req.user._id;
  const updated = await Post.findOneAndUpdate(
    { _id: req.params.id, likedBy: me },
    { $pull: { likedBy: me }, $inc: { likesCount: -1 } },
    { new: true }
  )
    .select("likesCount")
    .lean();

  if (updated) {
    return res.json({ liked: false, likes: updated.likesCount });
  }

  const existing = await Post.findById(req.params.id)
    .select("likesCount")
    .lean();

  if (!existing) {
    return res.status(404).json({ message: "Post not found." });
  }

  return res.json({ liked: false, likes: existing.likesCount });
}

async function bookmarkPost(req, res) {
  const me = req.user._id;
  const exists = await Post.exists({ _id: req.params.id, ...visibleTo(me) });

  if (!exists) {
    return res.status(404).json({ message: "Post not found." });
  }

  try {
    await Bookmark.updateOne(
      { user: me, post: req.params.id },
      { $setOnInsert: { user: me, post: req.params.id } },
      { upsert: true }
    );
  } catch (error) {
    // A concurrent identical request already created it.
    if (error.code !== 11000) throw error;
  }

  return res.json({ bookmarked: true });
}

async function removeBookmark(req, res) {
  await Bookmark.deleteOne({ user: req.user._id, post: req.params.id });
  return res.json({ bookmarked: false });
}

module.exports = {
  listPosts,
  createPost,
  updatePost,
  deletePost,
  archivePost,
  unarchivePost,
  addComment,
  likePost,
  unlikePost,
  bookmarkPost,
  removeBookmark,
};
