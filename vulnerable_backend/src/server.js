require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");

async function startServer() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 64) {
    throw new Error("JWT_SECRET must contain at least 64 characters.");
  }

  await connectDB();

  const port = Number(process.env.PORT) || 5000;

  app.listen(port, "127.0.0.1", () => {
    console.log(`Backend running at http://127.0.0.1:${port}`);
  });
}

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exit(1);
});
