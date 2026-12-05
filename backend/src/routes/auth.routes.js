const express = require("express");
const { getDatabase } = require("../config/mongodb");
const { getValkey } = require("../config/valkey");
const { getCookie } = require("../utils/cookies");
const { hashPassword, verifyPassword } = require("../utils/passwords");
const crypto = require("node:crypto");
const { ensureUserInMemgraph } = require("../utils/createMemUser");
const { createSearchUser } = require("../utils/createSearchUser");

const router = express.Router();


router.post("/register", async (request, response, next) => {
  try {
    const {
      username,
      password,
      confirmPassword,
      fullName,
      birthDate,
      avatar,
    } = request.body;

    if (!username || !password || !confirmPassword || !fullName || !birthDate) {
      return response.status(400).json({
        error: "Username, password, fullName and birthDate are required.",
      });
    }

    const requiredTextFields = [
      username,
      password,
      confirmPassword,
      fullName,
      birthDate,
    ];

    if (requiredTextFields.some((value) => typeof value !== "string")) {
      return response.status(400).json({
        error: "Registration fields must be strings.",
      });
    }

    if (avatar !== undefined && typeof avatar !== "string") {
      return response.status(400).json({
        error: "Avatar must be a URL string.",
      });
    }

    if (password !== confirmPassword) {
      return response.status(400).json({
        error: "Passwords do not match.",
      });
    }

    if (password.length < 8) {
      return response.status(400).json({
        error: "Password must contain at least 8 characters.",
      });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const parsedBirthDate = new Date(birthDate);

    if (!normalizedUsername) {
      return response.status(400).json({
        error: "Username cannot be empty.",
      });
    }

    if (Number.isNaN(parsedBirthDate.getTime())) {
      return response.status(400).json({
        error: "Birth date is invalid.",
      });
    }

    const database = getDatabase();
    const users = database.collection("users");

    const existingUser = await users.findOne(
      { username: normalizedUsername },
      { projection: { _id: 1 } }
    );

    if (existingUser) {
      return response.status(409).json({
        error: "Username is already registered.",
      });
    }

    const { passwordHash, passwordSalt } = await hashPassword(password);

    const now = new Date();

    const result = await users.insertOne({
      username: normalizedUsername,
      password_hash: passwordHash,
      password_salt: passwordSalt,
      full_name: fullName.trim(),
      birth_date: parsedBirthDate,
      avatar_url: avatar?.trim() || null,
      role: "user",
      status: "active",
      created_at: now,
      updated_at: now,
    });

    const userId = result.insertedId.toString();
    
    // Crear usuario en Memgraph
    await ensureUserInMemgraph(userId);

    // Crear usuario en OpenSearch
    await createSearchUser(
      userId,
      normalizedUsername,
      fullName.trim()
    );


    return response.status(201).json({
      message: "User registered successfully.",
      user: {
        id: result.insertedId,
        username: normalizedUsername,
        fullName: fullName.trim(),
        avatarUrl: avatar?.trim() || null,
        role: "user",
      },
    });

  } catch (error) {
    if (error.code === 11000) {
      return response.status(409).json({
        error: "Username is already registered.",
      });
    }
    next(error);
  }
});

router.post("/login", async (request, response, next) => {
  try {
    const { username, password } = request.body;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return response.status(400).json({
        error: "Username and password are required.",
      });
    }

    const normalizedUsername = username.trim().toLowerCase();

    const database = getDatabase();

    const user = await database.collection("users").findOne(
      { username: normalizedUsername },
      {
        projection: {
          username: 1,
          password_hash: 1,
          password_salt: 1,
          full_name: 1,
          avatar_url: 1,
          role: 1,
          status: 1,
        },
      }
    );

    if (!user) {
      return response.status(401).json({
        error: "Invalid username or password.",
      });
    }

    const passwordMatches = await verifyPassword(
      password,
      user.password_hash,
      user.password_salt
    );

    if (!passwordMatches) {
      return response.status(401).json({
        error: "Invalid username or password.",
      });
    }

    if (user.status !== "active") {
      return response.status(403).json({
        error: "User account is not active.",
      });
    }

    const valkey = getValkey();
    const token = crypto.randomBytes(32).toString("hex");
    const sessionKey = `sesion:${token}`;
    const sessionDurationSeconds = 24 * 60 * 60;

    await valkey
      .multi()
      .hset(sessionKey, {
        user_id: user._id.toString(),
        username: user.username,
        role: user.role,
        created_at: new Date().toISOString(),
      })
      .expire(sessionKey, sessionDurationSeconds)
      .exec();

    response.cookie("playtico_session", token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: sessionDurationSeconds * 1000,
      path: "/",
    });

    return response.status(200).json({
      message: "Login successful.",
      user: {
        id: user._id,
        username: user.username,
        fullName: user.full_name,
        avatarUrl: user.avatar_url,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", async (request, response, next) => {
  try {
    const token = getCookie(request, "playtico_session");

    if (token) {
      const valkey = getValkey();
      await valkey.del(`sesion:${token}`);
    }

    response.clearCookie("playtico_session", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    return response.status(200).json({
      message: "Logout successful.",
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
