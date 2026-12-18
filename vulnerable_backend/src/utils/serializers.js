const { normalizeLocalImageUrl } = require("./local-media");

function serializeComments(comments = []) {
  const result = {};
  for (const comment of comments) {
    result[comment._id.toString()] = {
      commenterID: comment.commenter.toString(),
      commentText: comment.text,
      commentTime: comment.createdAt.getTime(),
    };
  }
  return result;
}

function serializePost(post) {
  return {
    postID: post._id.toString(),
    postByID: post.author.toString(),
    caption: post.caption,
    content: post.content,
    img: normalizeLocalImageUrl(post.img),
    tags: post.tags || [],
    archive: post.archive,
    likes: post.likesCount,
    time: post.createdAt.getTime(),
    comments: serializeComments(post.comments),
  };
}

function serializeDraft(draft) {
  return {
    draftID: draft._id.toString(),
    caption: draft.caption,
    content: draft.content,
    img: normalizeLocalImageUrl(draft.img),
    tags: draft.tags || [],
  };
}

function serializeProfile(user, { includeEmail = false } = {}) {
  const profile = {
    userID: user._id.toString(),
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: user.fullName,
    handle: user.handle,
    bio: user.bio,
    dp: normalizeLocalImageUrl(user.dp),
    website: user.website,
    background: normalizeLocalImageUrl(user.background || ""),
  };
  if (includeEmail) profile.email = user.email;
  return profile;
}

module.exports = {
  serializePost,
  serializeDraft,
  serializeProfile,
};
