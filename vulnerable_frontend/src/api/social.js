import { createAsyncThunk } from "@reduxjs/toolkit";
import { api } from "./api";

// Data layer for posts, comments, likes, follows, bookmarks, drafts and
// notifications. It talks to the Node/Express/MongoDB backend and keeps the
// same function names and data shapes the components already used.
//
// The signed-in user is identified by the session cookie, so the userID
// arguments that some functions still receive are not sent to the server.

const POSTS_PER_PAGE = 10;
const MAX_LIST_SIZE = 100;

const buildQuery = (params) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  });
  return query.toString();
};

const fetchPosts = (params) => api.get(`/api/posts?${buildQuery(params)}`);

// The server returns clean lists; the components expect the older
// "one document per section" layout, so convert it here.
const toUserDataShape = ({
  profile,
  postIDs = [],
  likedPostIDs = [],
  bookmarkIDs = [],
  following = [],
  followers = [],
  drafts = [],
  notifications = [],
}) => ({
  userData: profile,
  posts: { posts: postIDs },
  likedPost: { likedPost: likedPostIDs },
  bookmarks: { bookmarks: bookmarkIDs },
  follow: { following, followers },
  drafts: Object.fromEntries(
    drafts.map(({ draftID, ...draft }) => [draftID, draft])
  ),
  notifications: { notifications },
});

const postsToMap = (posts) =>
  Object.fromEntries(posts.map((post) => [post.postID, post]));

// ---------------------------------------------------------------- users ----

const updateUserData = async (userID, userData) => {
  const { handle, bio, website, dp, background } = userData;
  const updates = { handle, bio, website, dp, background };
  Object.keys(updates).forEach((key) => {
    if (updates[key] === undefined) delete updates[key];
  });
  await api.patch("/api/users/me", updates);
};

const getUserList = createAsyncThunk("get/userList", async () => {
  try {
    const { users } = await api.get("/api/users");
    return Object.fromEntries(
      users.map(({ userID, fullName, handle, dp }) => [
        userID,
        { fullName, handle, dp },
      ])
    );
  } catch (err) {
    console.error("Error during fetching data: ", err);
    return {};
  }
});

const getUserData = createAsyncThunk("get/userdata", async () => {
  try {
    return toUserDataShape(await api.get("/api/users/me/data"));
  } catch (err) {
    console.error("Error during fetching data: ", err);
    return {};
  }
});

const getOtherUserData = async (userID, setState) => {
  try {
    setState(toUserDataShape(await api.get(`/api/users/${userID}/data`)));
  } catch (err) {
    console.error("Error during fetching data: ", err);
  }
};

const follow = async (currentUserID, userToFollowID) => {
  await api.post(`/api/users/${userToFollowID}/follow`);
};

const unFollow = async (currentUserID, userToUnFollowID) => {
  await api.delete(`/api/users/${userToUnFollowID}/follow`);
};

// ---------------------------------------------------------------- posts ----

const newPost = async (postCaption, postContent, userID, postImg, tags) => {
  await api.post("/api/posts", {
    caption: postCaption,
    content: postContent,
    img: postImg,
    tags,
  });
};

const updatePost = async (postID, { caption, content, img, tags }) => {
  await api.patch(`/api/posts/${postID}`, { caption, content, img, tags });
};

const deletePost = async (postID) => {
  await api.delete(`/api/posts/${postID}`);
};

const archivePost = async (postID) => {
  await api.post(`/api/posts/${postID}/archive`);
};

const unArchivePost = async (postID) => {
  await api.delete(`/api/posts/${postID}/archive`);
};

const getPosts = createAsyncThunk("get/allPost", async () => {
  try {
    const { posts } = await fetchPosts({ limit: MAX_LIST_SIZE });
    return postsToMap(posts);
  } catch (err) {
    console.error("Error during fetching data: ", err);
    return {};
  }
});

const getUserPost = createAsyncThunk("get/userPost", async (userID) => {
  try {
    const { posts } = await fetchPosts({
      author: userID,
      limit: MAX_LIST_SIZE,
    });
    return { posts: posts.map((post) => post.postID) };
  } catch (err) {
    console.error("Error during fetching data: ", err);
    return { posts: [] };
  }
});

const addComment = async (postID, commentText) => {
  await api.post(`/api/posts/${postID}/comments`, { commentText });
};

const likePost = async (postID) => {
  await api.post(`/api/posts/${postID}/like`);
};

const dislikePost = async (postID) => {
  await api.delete(`/api/posts/${postID}/like`);
};

const bookmarkPost = async (postID) => {
  await api.post(`/api/posts/${postID}/bookmark`);
};

const removeBookmark = async (postID) => {
  await api.delete(`/api/posts/${postID}/bookmark`);
};

// --------------------------------------------------- drafts, notifications --

const addToDraft = async (userID, postData) => {
  const { caption, content, img, tags } = postData;
  await api.post("/api/drafts", { caption, content, img, tags });
};

const deleteFromDraft = async (userID, draftID) => {
  try {
    await api.delete(`/api/drafts/${draftID}`);
  } catch (err) {
    console.error(err);
  }
};

const clearNotifications = async () => {
  await api.delete("/api/notifications");
};

// ------------------------------------------------ lists with pagination ----
//
// "lastPost" used to be a Firestore document used as a cursor. It is now a
// small object { offset, hasMore } that tells the server where to continue.

const nextCursor = ({ nextOffset, hasMore }) => ({
  offset: nextOffset,
  hasMore,
});

const loadPage = async (
    params,
    { setPostsArray, setLoading, setLastPost, append = true }
) => {
  setLoading(true);

  try {
    const result = await fetchPosts(params);

    setPostsArray((prevState) =>
        append ? [...prevState, ...result.posts] : result.posts
    );

    if (setLastPost) {
      setLastPost(nextCursor(result));
    }
  } catch (error) {
    console.error("Error during fetching posts:", error);
  } finally {
    setLoading(false);
  }
};
const loadNextPage = async (params, lastPost, handlers) => {
  if (lastPost?.hasMore === false) return;
  await loadPage(
    { ...params, offset: lastPost?.offset ?? 0 },
    { ...handlers, append: true }
  );
};

const explorePagePosts = (setPaginatedPost, setLoading, setLastPost, sortBy) =>
  loadPage(
    { sortBy, limit: POSTS_PER_PAGE, offset: 0, archived: "false" },
    { setPostsArray: setPaginatedPost, setLoading, setLastPost }
  );

const getMoreExplorePosts = (
  lastPost,
  setPaginatedPost,
  setLoading,
  setLastPost,
  sortBy
) =>
  loadNextPage(
    { sortBy, limit: POSTS_PER_PAGE, archived: "false" },
    lastPost,
    { setPostsArray: setPaginatedPost, setLoading, setLastPost }
  );

const userPosts = (userID, setPostsArray, setLoading, setLastPost) =>
  loadPage(
    { author: userID, limit: POSTS_PER_PAGE, offset: 0, archived: "false" },
    { setPostsArray, setLoading, setLastPost }
  );

const getMoreUserPosts = (
  userID,
  lastPost,
  setPostsArray,
  setLoading,
  setLastPost
) =>
  loadNextPage(
    { author: userID, limit: POSTS_PER_PAGE, archived: "false" },
    lastPost,
    { setPostsArray, setLoading, setLastPost }
  );

const archivedPosts = (userID, setPostsArray, setLoading, setLastPost) =>
  loadPage(
    { author: userID, limit: POSTS_PER_PAGE, offset: 0, archived: "true" },
    { setPostsArray, setLoading, setLastPost }
  );

const getMoreArchivedPosts = (
  userID,
  lastPost,
  setPostsArray,
  setLoading,
  setLastPost
) =>
  loadNextPage(
    { author: userID, limit: POSTS_PER_PAGE, archived: "true" },
    lastPost,
    { setPostsArray, setLoading, setLastPost }
  );

const getTaggedPosts = (tag, setPostsArray, setLoading) =>
  loadPage(
    { tag, limit: MAX_LIST_SIZE, offset: 0, archived: "false" },
    { setPostsArray, setLoading, append: false }
  );

const getBookmarkedPosts = (setPostsArray, setLoading) =>
  loadPage(
    { bookmarked: "true", limit: MAX_LIST_SIZE, offset: 0, archived: "false" },
    { setPostsArray, setLoading, append: false }
  );

export {
  getPosts,
  getUserPost,
  getUserData,
  getUserList,
  newPost,
  addComment,
  likePost,
  dislikePost,
  deletePost,
  updatePost,
  follow,
  unFollow,
  bookmarkPost,
  removeBookmark,
  getOtherUserData,
  updateUserData,
  addToDraft,
  deleteFromDraft,
  clearNotifications,
  archivePost,
  unArchivePost,
  getTaggedPosts,
  explorePagePosts,
  getMoreExplorePosts,
  userPosts,
  getMoreUserPosts,
  archivedPosts,
  getMoreArchivedPosts,
  getBookmarkedPosts,
};
