const { getSession } = require("../config/memgraph");

async function ensureUserInMemgraph(userId) {
  const session = await getSession();

  try {
    await session.run(
      `
      MERGE (user:User {id: $userId})
      `,
      { userId }
    );

    return true;
  } finally {
    await session.close();
  }
}

module.exports = { ensureUserInMemgraph };