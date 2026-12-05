require("dotenv").config();

const { MongoClient } = require("mongodb");

async function testConnection() {
  const uri = process.env.MONGODB_URI;
  const databaseName = process.env.MONGODB_DB || "playtico";

  if (!uri) {
    throw new Error("MONGODB_URI is not defined in the .env file");
  }

  const client = new MongoClient(uri);

  try {
    await client.connect();
    await client.db(databaseName).command({ ping: 1 });
    console.log(`MongoDB Atlas connection successful: ${databaseName}`);
  } finally {
    await client.close();
  }
}

testConnection().catch((error) => {
  console.error("MongoDB Atlas connection failed:", error.message);
  process.exit(1);
});
