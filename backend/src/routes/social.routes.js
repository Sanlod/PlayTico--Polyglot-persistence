const express = require("express");
const { ObjectId } = require("mongodb");

const { getCassandra } = require("../config/cassandra");
const { getSession } = require("../config/memgraph");
const { getDatabase } = require("../config/mongodb");
const { getOpenSearch } = require("../config/opensearch");
const { requireAuth } = require("../middleware/auth.middleware");
const { createNotification } = require("../utils/createNotification");

const router = express.Router();

const DEFAULT_CATEGORIES = new Map([
  ["running", "Corrida"],
  ["football", "Fútbol"],
  ["cycling", "Ciclismo"],
  ["yoga", "Yoga"],
]);

function normalizeCategory(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function categoryName(code) {
  const knownName = DEFAULT_CATEGORIES.get(code);

  if (knownName) {
    return knownName;
  }

  return code
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function serializeUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    name: user.full_name,
    avatarUrl: user.avatar_url,
  };
}

async function findUsers(userIds) {
  const objectIds = userIds
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));

  if (objectIds.length === 0) {
    return [];
  }

  const database = getDatabase();
  const users = await database
    .collection("users")
    .find(
      { _id: { $in: objectIds } },
      {
        projection: {
          username: 1,
          full_name: 1,
          avatar_url: 1,
        },
      },
    )
    .toArray();

  const usersById = new Map(
    users.map((user) => [user._id.toString(), serializeUser(user)]),
  );

  return userIds.map((id) => usersById.get(id)).filter(Boolean);
}

// POST Social Feed
router.post("/feed-event", requireAuth, async (request, response) => {
  try {
    const userId = request.auth.userId.toString();
    const { activityId, eventType } = request.body;

    if (!activityId || !eventType) {
      return response.status(400).json({
        error: "activityId and eventType are required",
      });
    }

    if (!["registered", "attended"].includes(eventType)) {
      return response.status(400).json({
        error: "Invalid event type",
      });
    }

    const cassandra = getCassandra();

    await cassandra.execute(
      `
        INSERT INTO social_activity_by_user (
          user_id,
          event_time,
          activity_id,
          event_type
        )
        VALUES (?, now(), ?, ?)
      `,
      [userId, activityId, eventType],
      { prepare: true },
    );

    return response.status(201).json({
      message: "Social feed event created",
    });
  } catch (error) {
    console.error("Error posting feed event:", error);

    return response.status(500).json({
      error: "Could not post social feed event",
    });
  }
});

// GET Social Feed
router.get("/feed", requireAuth, async (request, response) => {
  const session = await getSession();

  try {
    const currentUserId = request.auth.userId.toString();
    const followedResult = await session.run(
      `
        MATCH (currentUser:User {id: $currentUserId})
              -[:FOLLOWS]->(followedUser:User)
        RETURN followedUser.id AS userId
      `,
      { currentUserId },
    );

    const followedUserIds = followedResult.records.map((record) =>
      record.get("userId"),
    );

    if (followedUserIds.length === 0) {
      return response.json({ feed: [] });
    }

    const cassandra = getCassandra();
    const feed = [];

    for (const userId of followedUserIds) {
      const result = await cassandra.execute(
        `
          SELECT user_id, event_time, activity_id, event_type
          FROM social_activity_by_user
          WHERE user_id = ?
        `,
        [userId],
        { prepare: true },
      );

      for (const row of result.rows) {
        feed.push({
          userId: row.user_id,
          eventTime: row.event_time,
          activityId: row.activity_id,
          eventType: row.event_type,
        });
      }
    }

    if (feed.length === 0) {
      return response.json({ feed: [] });
    }

    const database = getDatabase();
    const activityIds = [
      ...new Set(
        feed
          .map((item) => item.activityId)
          .filter((id) => ObjectId.isValid(id)),
      ),
    ].map((id) => new ObjectId(id));

    const activities = await database
      .collection("activities")
      .find({ _id: { $in: activityIds } })
      .toArray();

    const users = await findUsers([
      ...new Set(feed.map((item) => item.userId)),
    ]);
    const activitiesById = new Map(
      activities.map((activity) => [activity._id.toString(), activity]),
    );
    const usersById = new Map(users.map((user) => [user.id, user]));

    const enrichedFeed = feed.map((item) => ({
      ...item,
      activity: activitiesById.get(item.activityId) || null,
      user: usersById.get(item.userId) || null,
    }));

    const eventTime = (value) => {
      if (value && typeof value.getDate === "function") {
        return value.getDate().getTime();
      }

      const parsed = new Date(value).getTime();
      return Number.isNaN(parsed) ? 0 : parsed;
    };

    const limitedFeed = enrichedFeed
      .sort(
        (first, second) =>
          eventTime(second.eventTime) - eventTime(first.eventTime),
      )
      .slice(0, 4);

    return response.json({ feed: limitedFeed });
  } catch (error) {
    console.error("Error loading social feed:", error);

    return response.status(500).json({
      error: "Could not load social feed",
    });
  } finally {
    await session.close();
  }
});

// GET Activity suggestions
router.get("/activity-suggestions", requireAuth, async (request, response) => {
  const session = await getSession();

  try {
    const currentUserId = request.auth.userId.toString();
    const preferenceResult = await session.run(
      `
        MATCH (currentUser:User {id: $currentUserId})
        OPTIONAL MATCH (currentUser)-[:LIKES_CATEGORY]->(ownCategory:Category)
        WITH currentUser, collect(DISTINCT ownCategory.name) AS ownCategories
        OPTIONAL MATCH (currentUser)-[:FOLLOWS]->(:User)
              -[:LIKES_CATEGORY]->(followedCategory:Category)
        RETURN ownCategories,
               collect(DISTINCT followedCategory.name) AS followedCategories
      `,
      { currentUserId },
    );

    if (preferenceResult.records.length === 0) {
      return response.json({ activities: [] });
    }

    const record = preferenceResult.records[0];
    const preferredCategories = [
      ...new Set(
        [
          ...(record.get("ownCategories") || []),
          ...(record.get("followedCategories") || []),
        ].filter(Boolean),
      ),
    ];

    if (preferredCategories.length === 0) {
      return response.json({ activities: [] });
    }

    const suggestionResult = await session.run(
      `
        MATCH (activity:Activity)-[:IN_CATEGORY]->(category:Category)
        WHERE category.name IN $preferredCategories
        RETURN DISTINCT activity.id AS activityId
        LIMIT 10
      `,
      { preferredCategories },
    );

    const activityIds = suggestionResult.records
      .map((item) => item.get("activityId"))
      .filter((id) => ObjectId.isValid(id))
      .map((id) => new ObjectId(id));

    if (activityIds.length === 0) {
      return response.json({ activities: [] });
    }

    const database = getDatabase();
    const activities = await database
      .collection("activities")
      .find({ _id: { $in: activityIds } })
      .toArray();

    return response.json({ activities });
  } catch (error) {
    console.error("Error loading activity suggestions:", error);

    return response.status(500).json({
      error: "Could not load activity suggestions",
    });
  } finally {
    await session.close();
  }
});

// GET Following User
router.get("/following", requireAuth, async (request, response) => {
  const session = await getSession();

  try {
    const currentUserId = request.auth.userId.toString();
    const result = await session.run(
      `
        MATCH (currentUser:User {id: $currentUserId})
              -[:FOLLOWS]->(followedUser:User)
        RETURN followedUser.id AS userId
      `,
      { currentUserId },
    );

    const userIds = result.records.map((record) => record.get("userId"));
    const users = await findUsers(userIds);

    return response.json({ users });
  } catch (error) {
    console.error("Error loading followed users:", error);

    return response.status(500).json({
      error: "Could not load followed users",
    });
  } finally {
    await session.close();
  }
});

// POST Follow User
router.post("/follow/:userId", requireAuth, async (request, response) => {
  const { userId } = request.params;
  const currentUserId = request.auth.userId.toString();

  if (!ObjectId.isValid(userId) || userId === currentUserId) {
    return response.status(400).json({
      error: "Invalid user",
    });
  }

  const mongodb = getDatabase();

  const currentUser = await mongodb
    .collection("users")
    .findOne({
      _id: new ObjectId(currentUserId)
    });

  const targetUser = await mongodb
    .collection("users")
    .findOne({
      _id: new ObjectId(userId)
    });

  if (!targetUser) {
    return response.status(404).json({
      error: "User not found",
    });
  }

  const session = await getSession();

  try {
    await session.run(
      `
        MERGE (currentUser:User {id: $currentUserId})
        MERGE (targetUser:User {id: $userId})
        MERGE (currentUser)-[:FOLLOWS]->(targetUser)
      `,
      { currentUserId, userId },
    );

    await createNotification(
      userId,
      "follow_received",
      `El usuario ${currentUser.username} te ha seguido`,
      currentUserId
    );

    await createNotification(
      currentUserId,
      "follow_sent",
      `Has seguido al usuario ${targetUser.username}`,
      userId
    );

    response.status(201).json({
      message: "User followed successfully",
      userId,
    });
    
  } catch (error) {
    console.error("Error following user:", error);

    return response.status(500).json({
      error: "Could not follow user",
    });
  } finally {
    await session.close();
  }
});

// DELETE Follow (unfollow)
router.delete("/follow/:userId", requireAuth, async (request, response) => {
  const { userId } = request.params;
  const currentUserId = request.auth.userId.toString();

  if (!ObjectId.isValid(userId) || userId === currentUserId) {
    return response.status(400).json({
      error: "Invalid user",
    });
  }

  const session = await getSession();

  try {
    await session.run(
      `
        MATCH (currentUser:User {id: $currentUserId})
              -[follow:FOLLOWS]->(targetUser:User {id: $userId})
        DELETE follow
      `,
      { currentUserId, userId },
    );

    await createNotification(
      userId,
      "follow",
      "Un usuario empezó a seguirte",
      currentUserId
    );
    return response.json({
      message: "User unfollowed successfully",
      userId,
    });
  } catch (error) {
    console.error("Error unfollowing user:", error);

    return response.status(500).json({
      error: "Could not unfollow user",
    });
  } finally {
    await session.close();
  }
});

// GET Categories
router.get("/categories", requireAuth, async (request, response) => {
  const session = await getSession();

  try {
    const currentUserId = request.auth.userId.toString();
    const database = getDatabase();

    const [storedCategories, activityCategories, likedResult] =
      await Promise.all([
        database
          .collection("categories")
          .find(
            {},
            {
              projection: {
                _id: 0,
                code: 1,
                name: 1,
              },
            },
          )
          .toArray(),
        database.collection("activities").distinct("category"),
        session.run(
          `
            MATCH (user:User {id: $currentUserId})
                  -[:LIKES_CATEGORY]->(category:Category)
            RETURN category.name AS category
          `,
          { currentUserId },
        ),
      ]);

    const categoriesByCode = new Map();

    for (const [code, name] of DEFAULT_CATEGORIES) {
      categoriesByCode.set(code, { code, name });
    }

    for (const category of storedCategories) {
      const code = normalizeCategory(category.code);

      if (code) {
        categoriesByCode.set(code, {
          code,
          name: category.name || categoryName(code),
        });
      }
    }

    for (const value of activityCategories) {
      const code = normalizeCategory(value);

      if (code && !categoriesByCode.has(code)) {
        categoriesByCode.set(code, {
          code,
          name: categoryName(code),
        });
      }
    }

    const likedCategories = new Set(
      likedResult.records.map((item) => item.get("category")).filter(Boolean),
    );

    const categories = [...categoriesByCode.values()]
      .map((category) => ({
        ...category,
        liked: likedCategories.has(category.code),
      }))
      .sort((first, second) => first.name.localeCompare(second.name, "es"));

    return response.json({ categories });
  } catch (error) {
    console.error("Error loading categories:", error);

    return response.status(500).json({
      error: "Could not load categories",
    });
  } finally {
    await session.close();
  }
});

// POST likes category
router.post("/categories/:category/like", requireAuth, async (request, response) => {
    const category = normalizeCategory(request.params.category);

    if (!category || category.length > 60) {
      return response.status(400).json({
        error: "Invalid category",
      });
    }

    const session = await getSession();

    try {
      const currentUserId = request.auth.userId.toString();

      await session.run(
        `
          MERGE (user:User {id: $currentUserId})
          MERGE (categoryNode:Category {name: $category})
          MERGE (user)-[:LIKES_CATEGORY]->(categoryNode)
        `,
        { currentUserId, category },
      );

      return response.status(201).json({
        message: "Category liked successfully",
        category,
      });
    } catch (error) {
      console.error("Error liking category:", error);

      return response.status(500).json({
        error: "Could not like category",
      });
    } finally {
      await session.close();
    }
  },
);

// DELETE likes category
router.delete("/categories/:category/like", requireAuth, async (request, response) => {
    const category = normalizeCategory(request.params.category);

    if (!category || category.length > 60) {
      return response.status(400).json({
        error: "Invalid category",
      });
    }

    const session = await getSession();

    try {
      const currentUserId = request.auth.userId.toString();

      await session.run(
        `
          MATCH (user:User {id: $currentUserId})
                -[like:LIKES_CATEGORY]->
                (categoryNode:Category {name: $category})
          DELETE like
        `,
        { currentUserId, category },
      );

      return response.json({
        message: "Category unliked successfully",
        category,
      });
    } catch (error) {
      console.error("Error unliking category:", error);

      return response.status(500).json({
        error: "Could not unlike category",
      });
    } finally {
      await session.close();
    }
  },
);

// GET User Suggestions
router.get("/user-suggestions", requireAuth, async (request, response) => {
  const session = await getSession();

  try {
    const currentUserId = request.auth.userId.toString();
    const result = await session.run(
      `
        MATCH (currentUser:User {id: $currentUserId})
              -[:FOLLOWS]->(:User)
              -[:FOLLOWS]->(suggestedUser:User)
        OPTIONAL MATCH (currentUser)
              -[alreadyFollowing:FOLLOWS]->(suggestedUser)
        WITH suggestedUser, alreadyFollowing
        WHERE suggestedUser.id <> $currentUserId
          AND alreadyFollowing IS NULL
        RETURN DISTINCT suggestedUser.id AS userId
        LIMIT 10
      `,
      { currentUserId },
    );

    const userIds = result.records.map((item) => item.get("userId"));
    const users = await findUsers(userIds);

    return response.json({ users });
  } catch (error) {
    console.error("Error loading user suggestions:", error);

    return response.status(500).json({
      error: "Could not load user suggestions",
    });
  } finally {
    await session.close();
  }
});


// GET Search Users
router.get("/users/search", requireAuth, async (request, response) => {
  const session = await getSession();

  try {
    const openSearch = getOpenSearch();
    const currentUserId = request.auth.userId.toString();
    const text = request.query.texto?.trim();

    if (!text) {
      return response.json({ users: [] });
    }

    const result = await openSearch.search({
      index: "usuarios",
      body: {
        query: {
          bool: {
            should: [
              {
                multi_match: {
                  query: text,
                  fields: ["name^2", "username"],
                  fuzziness: "AUTO",
                },
              },
              {
                prefix: {
                  username: text.toLowerCase(),
                },
              },
            ],
            minimum_should_match: 1,
          },
        },
      },
    });

    const hits = result.body?.hits?.hits || result.hits?.hits || [];
    const users = hits
      .map((hit) => ({
        id: hit._id,
        ...hit._source,
      }))
      .filter((user) => user.id !== currentUserId);

    const followedResult = await session.run(
      `
        MATCH (currentUser:User {id: $currentUserId})
              -[:FOLLOWS]->(followedUser:User)
        RETURN followedUser.id AS userId
      `,
      { currentUserId },
    );

    const followedUserIds = new Set(
      followedResult.records.map((item) => item.get("userId")),
    );

    const usersWithFollowing = users.map((user) => ({
      ...user,
      following: followedUserIds.has(user.id),
    }));

    return response.json({ users: usersWithFollowing });
  } catch (error) {
    console.error("Error searching users:", error);

    return response.status(500).json({
      error: "Could not search users",
    });
  } finally {
    await session.close();
  }
});

module.exports = router;
