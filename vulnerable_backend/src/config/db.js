const mongoose = require("mongoose");

async function connectDB() {
  mongoose.set("strictQuery", true);

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
  });

  console.log("MongoDB connected:", mongoose.connection.name);
}

module.exports = connectDB;
