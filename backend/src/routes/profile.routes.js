const express = require("express");
const { requireAuth } = require("../middleware/auth.middleware");
const { getDatabase } = require("../config/mongodb");

const router = express.Router();

router.get("/", requireAuth, (request, response) => {
  const user = request.authUser;

  return response.status(200).json({
    user: {
      id: user._id,
      username: user.username,
      fullName: user.full_name,
      birthDate: user.birth_date,
      avatarUrl: user.avatar_url,
      role: user.role,
    },
  });
});

router.patch("/", requireAuth, async (request, response, next) => {
  try {
    const { fullName, birthDate, avatar } = request.body || {};
    const updates = {};

    if (fullName !== undefined) {
      if (typeof fullName !== "string" || !fullName.trim()) {
        return response.status(400).json({
          error: "Full name must be a non-empty string.",
        });
      }

      updates.full_name = fullName.trim();
    }

    if (birthDate !== undefined) {
      if (typeof birthDate !== "string") {
        return response.status(400).json({
          error: "Birth date must be a string.",
        });
      }

      const parsedBirthDate = new Date(birthDate);

      if (
        Number.isNaN(parsedBirthDate.getTime()) ||
        parsedBirthDate > new Date()
      ) {
        return response.status(400).json({
          error: "Birth date is invalid.",
        });
      }

      updates.birth_date = parsedBirthDate;
    }

    if (avatar !== undefined) {
      if (avatar !== null && typeof avatar !== "string") {
        return response.status(400).json({
          error: "Avatar must be a URL string or null.",
        });
      }

      updates.avatar_url = avatar?.trim() || null;
    }

    if (Object.keys(updates).length === 0) {
      return response.status(400).json({
        error: "No valid profile fields were provided.",
      });
    }

    updates.updated_at = new Date();

    const database = getDatabase();
    const users = database.collection("users");

   const updateResult = await users.updateOne(
        { _id: request.auth.userId },
        { $set: updates }
    );

    if (updateResult.matchedCount === 0) {
        return response.status(404).json({
            error: "User not found.",
        });
    }
    
    const updatedUser = await users.findOne(
      { _id: request.auth.userId },
      {
        projection: {
          username: 1,
          full_name: 1,
          birth_date: 1,
          avatar_url: 1,
          role: 1,
        },
      }
    );

    return response.status(200).json({
      message: "Profile updated successfully.",
      user: {
        id: updatedUser._id,
        username: updatedUser.username,
        fullName: updatedUser.full_name,
        birthDate: updatedUser.birth_date,
        avatarUrl: updatedUser.avatar_url,
        role: updatedUser.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;