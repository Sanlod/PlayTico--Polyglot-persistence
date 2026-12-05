const { ObjectId } = require("mongodb");
const { getDatabase } = require("../config/mongodb");
const { getValkey } = require("../config/valkey");
const { getCookie } = require("../utils/cookies");

function clearSessionCookie(response) {
  response.clearCookie("playtico_session", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}

async function requireAuth(request, response, next) {
  try {
    const token = getCookie(request, "playtico_session");

    if (!token) {
      return response.status(401).json({
        error: "Authentication required.",
      });
    }

    const valkey = getValkey();
    const sessionKey = `sesion:${token}`;
    const session = await valkey.hgetall(sessionKey);

    if (Object.keys(session).length === 0) {
      clearSessionCookie(response);

      return response.status(401).json({
        error: "Session is invalid or expired.",
      });
    }

    if (!ObjectId.isValid(session.user_id)) {
      await valkey.del(sessionKey);
      clearSessionCookie(response);

      return response.status(401).json({
        error: "Session is invalid or expired.",
      });
    }

    const database = getDatabase();
    const user = await database.collection("users").findOne(
      { _id: new ObjectId(session.user_id) },
      {
        projection: {
          username: 1,
          full_name: 1,
          birth_date: 1,
          avatar_url: 1,
          role: 1,
          status: 1,
        },
      },
    );

    if (!user || user.status !== "active") {
      await valkey.del(sessionKey);
      clearSessionCookie(response);

      return response.status(403).json({
        error: "User account is not active.",
      });
    }

    request.auth = {
      token,
      userId: user._id,
      username: user.username,
      role: user.role,
    };

    request.authUser = user;

    next();
  } catch (error) {
    next(error);
  }
}

function requireAdmin(request, response, next) {
  if (!request.auth || request.auth.role !== "admin") {
    return response.status(403).json({
      error: "Administrator access required.",
    });
  }

  next();
}

module.exports = {
  requireAuth,
  requireAdmin,
};
