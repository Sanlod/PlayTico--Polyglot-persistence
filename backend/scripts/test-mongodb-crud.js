require("dotenv").config({ quiet: true });

const { MongoClient } = require("mongodb");

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || "playtico";

if (!uri) {
  console.error("MONGODB_URI is not defined in backend/.env");
  process.exit(1);
}

const client = new MongoClient(uri);

let categories;
let insertedId;

async function testWriteAndRead() {
  try {
    await client.connect();

    const database = client.db(databaseName);
    categories = database.collection("categories");

    // Elimina únicamente un documento sobrante de una prueba interrumpida.
    await categories.deleteMany({ code: "__mongodb_crud_test__" });

    const testCategory = {
      code: "__mongodb_crud_test__",
      name: "Categoría de prueba",
      description: "Documento temporal para comprobar escritura y lectura",
      created_at: new Date(),
    };

    const insertResult = await categories.insertOne(testCategory);
    insertedId = insertResult.insertedId;

    console.log("Write successful.");
    console.log("Inserted document ID:", insertedId.toString());

    const storedCategory = await categories.findOne(
      { _id: insertedId },
      {
        projection: {
          _id: 0,
          code: 1,
          name: 1,
          description: 1,
          created_at: 1,
        },
      }
    );

    if (!storedCategory) {
      throw new Error("The inserted document could not be read.");
    }

    console.log("Read successful:");
    console.log(storedCategory);

    const deleteResult = await categories.deleteOne({ _id: insertedId });

    if (deleteResult.deletedCount !== 1) {
      throw new Error("The test document could not be removed.");
    }

    insertedId = undefined;

    console.log("Cleanup successful.");
    console.log(
      `MongoDB write and read test completed successfully: ${databaseName}`
    );
  } catch (error) {
    console.error("MongoDB write and read test failed:", error.message);
    process.exitCode = 1;
  } finally {
    // Si hubo un error después de insertar, intenta limpiar el documento.
    if (insertedId && categories) {
      try {
        await categories.deleteOne({ _id: insertedId });
      } catch (cleanupError) {
        console.error("Automatic cleanup failed:", cleanupError.message);
      }
    }

    await client.close();
  }
}

testWriteAndRead();
