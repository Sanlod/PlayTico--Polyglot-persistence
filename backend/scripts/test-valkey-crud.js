require("dotenv").config({ quiet: true });
const Redis = require("ioredis");

const host = process.env.VALKEY_HOST || "127.0.0.1";
const port = process.env.VALKEY_PORT || 6379;
const password = process.env.VALKEY_PASSWORD || undefined;

const testKey = "sesion:__valkey_crud_test__";
const client = new Redis ({host, port: Number(port),
    password,
    lazyConnect: true,
    maxRetriesPerRequest: 3,
});

async function testWriteAndRead() {
    try{
        await client.connect();
        await client.del(testKey);
        const testSession = {
            user_id: "999",
            rol: "tester",
            creada_en: new Date().toISOString(),
        };

        await client.hset(testKey, testSession);
        await client.expire(testKey, 60);

        console.log("Write successful");
        console.log("Inserted Hash key:", testKey);

        const storedSession = await client.hgetall(testKey);

        if (!storedSession || Object.keys(storedSession).length === 0) {
            throw new Error("The inserted key-value could not be read");
        }

        console.log("Read successful:");
        console.log(storedSession);

        const ttl = await client.ttl(testKey);
        console.log(`Key TTL: ${ttl} seconds.`);

        const deleteResult = await client.del(testKey);

        if (deleteResult !== 1){
            throw new Error("The test key could not be removed");
        }

        console.log("Cleanup successful");
        console.log(`Valkey write and read test completed successfully on ${host}:${port}`);
    }catch (error){
            console.error("Valkey write and read test failed:", error.message);
            process.exitCode = 1;
    }finally{
                try {
                    await client.del(testKey);
                } catch (_) {}

                await client.quit();
    }
}      

testWriteAndRead();
