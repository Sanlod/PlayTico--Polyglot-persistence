require("dotenv").config({ quiet: true });

const {
  connectMongoDB,
  closeMongoDB,
} = require("../src/config/mongodb");
const { hashPassword } = require("../src/utils/passwords");

async function seedAdmin() {
  try {
    const username = (process.env.ADMIN_USERNAME || "")
      .trim()
      .toLowerCase();
    const password = process.env.ADMIN_PASSWORD || "";
    const fullName =
      process.env.ADMIN_FULL_NAME?.trim() || "PlayTico Administrator";

    if (!username) {
      throw new Error("ADMIN_USERNAME is required.");
    }

    if (password.length < 8) {
      throw new Error(
        "ADMIN_PASSWORD must contain at least 8 characters."
      );
    }

    const database = await connectMongoDB();
    const users = database.collection("users");

    const existingAdmin = await users.findOne(
      { role: "admin" },
      { projection: { _id: 1, username: 1 } }
    );

    if (existingAdmin) {
      console.log(
        `Initial administrator already exists: ${existingAdmin.username}`
      );
      return;
    }

    const existingUsername = await users.findOne(
      { username },
      { projection: { _id: 1 } }
    );

    if (existingUsername) {
      throw new Error(
        "ADMIN_USERNAME is already registered as another user."
      );
    }

    const { passwordHash, passwordSalt } =
      await hashPassword(password);

    const now = new Date();

    const result = await users.insertOne({
      username,
      password_hash: passwordHash,
      password_salt: passwordSalt,
      full_name: fullName,
      birth_date: null,
      avatar_url: null,
      role: "admin",
      status: "active",
      created_at: now,
      updated_at: now,
    });

    console.log(
      `Initial administrator created successfully: ${result.insertedId}`
    );
  } catch (error) {
    console.error("Failed to seed initial administrator:", error.message);
    process.exitCode = 1;
  } finally {
    await closeMongoDB();
  }
}

seedAdmin();