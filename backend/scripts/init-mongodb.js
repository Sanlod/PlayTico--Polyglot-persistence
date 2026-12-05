require("dotenv").config({ quiet: true });

const { MongoClient } = require("mongodb");

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || "playtico";

if (!uri) {
  console.error("MONGODB_URI is not defined in backend/.env");
  process.exit(1);
}

const client = new MongoClient(uri);

async function createCollectionIfMissing(database, collectionName) {
  const exists = await database
    .listCollections({ name: collectionName }, { nameOnly: true })
    .hasNext();

  if (!exists) {
    await database.createCollection(collectionName);
    console.log(`Created collection: ${collectionName}`);
  } else {
    console.log(`Collection already exists: ${collectionName}`);
  }
}

async function initializeDatabase() {
  try {
    await client.connect();

    const database = client.db(databaseName);

    const collections = [
      "users",
      "categories",
      "activities",
      "enrollments",
      "reviews",
    ];

    for (const collectionName of collections) {
      await createCollectionIfMissing(database, collectionName);
    }

    await database.collection("users").createIndex(
      { username: 1 },
      { unique: true }
    );

    await database.collection("categories").createIndex(
      { code: 1 },
      { unique: true }
    );

    await database.collection("activities").createIndex({
      organizer_id: 1,
      starts_at: -1,
    });

    await database.collection("activities").createIndex({
      category_code: 1,
      starts_at: 1,
    });

    await database.collection("activities").createIndex({
      status: 1,
      starts_at: 1,
    });

    await database.collection("activities").createIndex(
      { location: "2dsphere" },
      { sparse: true }
    );

    await database.collection("enrollments").createIndex(
      { activity_id: 1, user_id: 1 },
      { unique: true }
    );

    await database.collection("enrollments").createIndex({
      user_id: 1,
      created_at: -1,
    });

    await database.collection("enrollments").createIndex({
      activity_id: 1,
      status: 1,
    });

    await database.collection("reviews").createIndex(
      { activity_id: 1, user_id: 1 },
      { unique: true }
    );

    // Actualización idempotente de valores por defecto para documentos existentes
    await database.collection("users").updateMany(
      { role: { $exists: false } },
      { $set: { role: "user", suspended: false } }
    );

    await database.collection("activities").updateMany(
      { capacity: { $exists: false } },
      { $set: { capacity: null } }
    );

    console.log(`MongoDB database initialized successfully: ${databaseName}`);
  } catch (error) {
    console.error("MongoDB initialization failed:", error.message);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

initializeDatabase();