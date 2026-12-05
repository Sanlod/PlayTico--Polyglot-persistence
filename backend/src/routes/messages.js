const express = require("express");
const router = express.Router();

const { getCassandra } = require("../config/cassandra");
const { getDatabase} = require("../config/mongodb");
const { requireAuth } = require("../middleware/auth.middleware");
const { createNotification } = require("../utils/createNotification");
const { ObjectId } = require("mongodb");


// POST Mensaje
router.post("/:userId", requireAuth, async (req, res) => {
    try {
        const senderId = req.auth.userId.toString();
        const receiverId = req.params.userId;
        const { message } = req.body;

        if (!message) {
            return res.status(400).json({
                error: "message is required"
            });
        }

        const conversationId = [senderId, receiverId]
            .sort()
            .join("_");

        const cassandra = getCassandra();

        const queryMessage = `
            INSERT INTO messages_by_conversation (
                conversation_id,
                sent_at,
                sender_id,
                message
            )
            VALUES (?, now(), ?, ?)
        `;

        const queryConversation = `
            INSERT INTO conversations_by_user (
                user_id,
                last_message_at,
                conversation_id,
                other_user_id,
                last_message
            )
            VALUES (?, now(), ?, ?, ?)
        `;

        // Guardar mensaje
        await cassandra.execute(
            queryMessage,
            [conversationId, senderId, message],
            { prepare: true }
        );

        // Conversación para el emisor
        await cassandra.execute(
            queryConversation,
            [senderId, conversationId, receiverId, message],
            { prepare: true }
        );

        // Conversación para el receptor
        await cassandra.execute(
            queryConversation,
            [receiverId, conversationId, senderId, message],
            { prepare: true }
        );

        // Notificación para el que recibe el mensaje
        await createNotification(
          receiverId,
          "message",
          "Tenés un nuevo mensaje",
          senderId
        );
        
        return res.status(201).json({
            message: "Message sent successfully"
        });

    } catch (error) {
        console.error("Error sending messages:", error);

        return res.status(500).json({
            error: "Could not send message"
        });
    }
});


// GET Lista de conversaciones
router.get("/conversations", requireAuth, async (req, res) => {
  try {
    const userId = req.auth.userId.toString();

    const cassandra = getCassandra();
    const mongodb = getDatabase();

    const query = `
      SELECT conversation_id,
             last_message_at,
             other_user_id,
             last_message
      FROM conversations_by_user
      WHERE user_id = ?
    `;

    const result = await cassandra.execute(
      query,
      [userId],
      { prepare: true }
    );

    // Quitar conversaciones repetidas.
    // Cassandra ya las devuelve de más reciente a más antigua.
    const uniqueConversations = [];

    const seen = new Set();

    for (const conversation of result.rows) {
      if (seen.has(conversation.conversation_id)) {
        continue;
      }

      seen.add(conversation.conversation_id);

      uniqueConversations.push(conversation);
    }

    // Sacar IDs de los otros usuarios
    const userIds = uniqueConversations
      .map(conversation => conversation.other_user_id)
      .filter(id => ObjectId.isValid(id))
      .map(id => new ObjectId(id));

    // Buscar los usuarios en MongoDB de una sola vez
    const users = await mongodb
      .collection("users")
      .find(
        {
          _id: { $in: userIds }
        },
        {
          projection: {
            username: 1,
            full_name: 1,
            avatar_url: 1
          }
        }
      )
      .toArray();

    // Combinar conversación + datos del usuario
    const conversations = uniqueConversations.map(conversation => {
      const user = users.find(
        user =>
          user._id.toString() ===
          conversation.other_user_id
      );

      return {
        conversation_id:
          conversation.conversation_id,

        last_message_at:
          conversation.last_message_at,

        other_user_id:
          conversation.other_user_id,

        last_message:
          conversation.last_message,

        other_username:
          user?.username || null,

        other_name:
          user?.full_name || null,

        other_avatar:
          user?.avatar_url || null
      };
    });

    return res.status(200).json({
      conversations
    });

  } catch (error) {
    console.error(
      "Error getting conversations:",
      error
    );

    return res.status(500).json({
      error: "Could not get conversations"
    });
  }
});


// GET Conversación individual
router.get("/:userId", requireAuth, async (req, res) => {
    try {
        const senderId = req.auth.userId.toString();
        const receiverId = req.params.userId;

        const conversationId = [senderId, receiverId]
            .sort()
            .join("_");

        const cassandra = getCassandra();

        const query = `
            SELECT conversation_id,
                   sent_at,
                   sender_id,
                   message
            FROM messages_by_conversation
            WHERE conversation_id = ?
        `;

        const result = await cassandra.execute(
            query,
            [conversationId],
            { prepare: true }
        );

        return res.status(200).json({
            currentUserId: senderId,
            messages: result.rows
        });

    } catch (error) {
        console.error("Error getting messages:", error);

        return res.status(500).json({
            error: "Could not get messages"
        });
    }
});


module.exports = router;