require("dotenv").config({ quiet: true });

const { MongoClient } = require("mongodb");

let client;
let database;

async function connectMongoDB() {
  if (database) {
    return database;
  }

  const uri = process.env.MONGODB_URI;
  const databaseName = process.env.MONGODB_DB || "playtico";

  if (!uri) {
    throw new Error("MONGODB_URI is not defined in backend/.env");
  }

  client = new MongoClient(uri);

  await client.connect();

  database = client.db(databaseName);
  await database.command({ ping: 1 });

  console.log(`MongoDB connected: ${databaseName}`);

  return database;
}

function getDatabase() {
  if (!database) {
    throw new Error("MongoDB has not been connected.");
  }

  return database;
}

async function closeMongoDB() {
  if (client) {
    await client.close();
    client = undefined;
    database = undefined;

    console.log("MongoDB connection closed.");
  }
}

module.exports = {
  connectMongoDB,
  getDatabase,
  closeMongoDB,
};
