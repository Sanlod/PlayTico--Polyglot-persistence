require("dotenv").config();
const cassandra = require("cassandra-driver");

const client = new cassandra.Client({
    contactPoints: [
        process.env.CASSANDRA_CONTACT_POINTS || "127.0.0.1"
    ],
    localDataCenter: process.env.CASSANDRA_LOCAL_DC || "dc1",
    keyspace: process.env.CASSANDRA_KEYSPACE || "playtico"
});

async function testCassandra() {
    try {
        await client.connect();

        const userId = "507f1f77bcf86cd799439011";
        const activityId = "507f191e810c19729de860ea";

        await client.execute(
            `
            INSERT INTO activity_history_by_user (
                user_id,
                attended_at,
                activity_id,
                activity_name,
                category
            )
            VALUES (?, now(), ?, ?, ?)
            `,
            [
                userId,
                activityId,
                "Partido de futbol",
                "Futbol"
            ],
            {
                prepare: true,
                consistency: cassandra.types.consistencies.quorum
            }
        );

        const result = await client.execute(
            `
            SELECT
                user_id,
                toTimestamp(attended_at) AS attended_at,
                activity_id,
                activity_name,
                category
            FROM activity_history_by_user
            WHERE user_id = ?
            `,
            [userId],
            {
                prepare: true,
                consistency: cassandra.types.consistencies.quorum
            }
        );

        console.log("Cassandra test successful");

        for (const row of result.rows) {
            console.log({
                user_id: row.user_id.toString(),
                attended_at: row.attended_at,
                activity_id: row.activity_id.toString(),
                activity_name: row.activity_name,
                category: row.category
            });
        }

    } catch (error) {
        console.error("Cassandra test failed:", error);
        process.exitCode = 1;
    } finally {
        await client.shutdown();
    }
}

testCassandra();