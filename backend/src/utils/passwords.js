const crypto = require("node:crypto");
const { promisify } = require("node:util");

const scryptAsync = promisify(crypto.scrypt);

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scryptAsync(password, salt, 64);

  return {
    passwordHash: derivedKey.toString("hex"),
    passwordSalt: salt,
  };
}

async function verifyPassword(password, passwordHash, passwordSalt) {
  if (
    typeof passwordHash !== "string" ||
    typeof passwordSalt !== "string"
  ) {
    return false;
  }

  const derivedKey = await scryptAsync(password, passwordSalt, 64);
  const storedHash = Buffer.from(passwordHash, "hex");

  if (storedHash.length !== derivedKey.length) {
    return false;
  }

  return crypto.timingSafeEqual(storedHash, derivedKey);
}

module.exports = {
  hashPassword,
  verifyPassword,
};