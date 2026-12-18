const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const fs = require("fs");
const path = require("path");
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const postRoutes = require("./routes/post.routes");
const draftRoutes = require("./routes/draft.routes");
const notificationRoutes = require("./routes/notification.routes");
const uploadRoutes = require("./routes/upload.routes");


const app = express();
app.disable("x-powered-by");
app.use(helmet());

const port = Number(process.env.PORT) || 5000;
const apiPublicOrigin = (() => {
  try {
    return new URL(process.env.API_PUBLIC_URL || `http://127.0.0.1:${port}`).origin;
  } catch (_) {
    return `http://127.0.0.1:${port}`;
  }
})();
const allowedOrigins = new Set(
  [
    process.env.CLIENT_ORIGIN,
    apiPublicOrigin,
    process.env.NODE_ENV === "production" ? null : "http://localhost:3000",
    process.env.NODE_ENV === "production" ? null : "http://127.0.0.1:3000",
  ].filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS origin not allowed."));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());


const uploadsDirectory = path.resolve(__dirname, "../uploads");
app.use(
  "/uploads",
  (req, res, next) => {
    // Uploaded files are public post/profile images and may be displayed by
    // the development frontend running on a different local port.
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
  express.static(uploadsDirectory, {
    dotfiles: "deny",
    index: false,
    fallthrough: true,
    maxAge: "7d",
    immutable: true,
  })
);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/drafts", draftRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/uploads", uploadRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ message: "API route not found." });
});

// The production build is served by this same local Node process. This makes
// the complete application usable at one localhost address with no CDN.
const frontendBuildDirectory = path.resolve(__dirname, "../../../frontend/file/build");
if (fs.existsSync(path.join(frontendBuildDirectory, "index.html"))) {
  app.use(express.static(frontendBuildDirectory, { index: false }));
  app.get("*", (req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/uploads/")) return next();
    return res.sendFile(path.join(frontendBuildDirectory, "index.html"));
  });
}

app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

app.use((err, req, res, next) => {
  console.error(err.message);
  if (res.headersSent) return next(err);
  res.status(500).json({ message: "Internal server error." });
});

module.exports = app;
