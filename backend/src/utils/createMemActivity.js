const { getSession } = require("../config/memgraph");

async function createMemActivity(activityId, category) {
  const session = await getSession();

  try {
    await session.run(
      `
      MERGE (activity:Activity {id: $activityId})
      MERGE (categoryNode:Category {name: $category})
      MERGE (activity)-[:IN_CATEGORY]->(categoryNode)
      `,
      {
        activityId,
        category,
      }
    );
  } finally {
    await session.close();
  }
}

module.exports = { createMemActivity };