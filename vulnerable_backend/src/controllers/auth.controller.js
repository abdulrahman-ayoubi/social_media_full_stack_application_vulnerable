const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { z } = require("zod");
const User = require("../models/User");

const registerSchema = z.object({
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(72),
});

const isProduction = process.env.NODE_ENV === "production";
const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "lax" : "strict",
  path: "/api",
  maxAge: 24 * 60 * 60 * 1000,
};

function createSession(userId, res) {
  const token = jwt.sign(
    {},
    process.env.JWT_SECRET,
    {
      subject: userId.toString(),
      algorithm: "HS256",
      expiresIn: "1d",
    }
  );

  res.cookie("access_token", token, cookieOptions);
}

function successResponse(res, statusCode, message, data = null) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

function errorResponse(res, statusCode, message, errors) {
  const body = { success: false, message };
  if (errors) body.errors = errors;
  return res.status(statusCode).json(body);
}

function publicUser(user) {
  return {
    userID: user._id.toString(),
    firstName: user.firstName,
    lastName: user.lastName,
    fullName: user.fullName,
    email: user.email,
    handle: user.handle,
    bio: user.bio,
    dp: user.dp,
    website: user.website,
  };
}

async function register(req, res) {
  const parsed = registerSchema.safeParse(req.body);

  if (!parsed.success) {
    return errorResponse(
      res,
      400,
      "Invalid registration data.",
      parsed.error.flatten().fieldErrors
    );
  }

  const { firstName, lastName, email, password } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    return errorResponse(res, 409, "Unable to register with these details.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    const user = await User.create({
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`,
      email: normalizedEmail,
      passwordHash,
    });

    createSession(user._id, res);

    return successResponse(res, 201, "Registration successful.", {
      user: publicUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return errorResponse(res, 409, "Unable to register with these details.");
    }
    throw error;
  }
}

async function login(req, res) {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return errorResponse(res, 400, "Invalid email or password.");
  }

  const { email, password } = parsed.data;

  const user = await User.findOne({
    email: email.toLowerCase(),
  }).select("+passwordHash");

  if (!user) {
    return errorResponse(res, 401, "Invalid email or password.");
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);

  if (!passwordMatches) {
    return errorResponse(res, 401, "Invalid email or password.");
  }

  createSession(user._id, res);

  return successResponse(res, 200, "Login successful.", {
    user: publicUser(user),
  });
}

async function me(req, res) {
  const user = await User.findById(req.user._id);

  if (!user) {
    return errorResponse(res, 401, "Authentication required.");
  }

  return successResponse(res, 200, "Authenticated user retrieved.", {
    user: publicUser(user),
  });
}

function logout(req, res) {
  res.clearCookie("access_token", {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "lax" : "strict",
    path: "/api",
  });

  return successResponse(res, 200, "Logged out successfully.");
}

module.exports = { register, login, me, logout };
