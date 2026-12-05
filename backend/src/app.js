require("dotenv").config({ quiet: true });

const express = require("express");
const cors = require("cors");

const healthRoutes = require("./routes/health.routes");
const errorHandler = require("./middleware/error-handler");
const postCuposRoutes = require("./routes/valkey/post-cupos");
const postLeaderboardRoutes = require("./routes/valkey/post-leaderb");
const getCuposRoutes = require("./routes/valkey/pull-cupos");
const getLeaderboardRoutes = require("./routes/valkey/pull-leaderb");

const createActivityRouter = require('./routes/createActivity');
const buscarActividadRouter = require('./routes/buscarActividad');
const getActivityRouter = require('./routes/getActivity');
const authRoutes = require("./routes/auth.routes");
const profileRoutes = require("./routes/profile.routes");
const historyRoutes = require("./routes/history.routes");

const organizerRoutes = require("./routes/organizer.routes");
const adminRoutes = require("./routes/admin.routes");

const joinUnjoinActivityRouter = require('./routes/join_unjoin_Activity');
const createCommentRouter = require('./routes/createComment');
const cloneActivityRouter = require('./routes/cloneActivity');

const socialRoutes = require('./routes/social.routes');
const messages = require('./routes/messages');
const notificationRoutes = require("./routes/notifications.routes");
const { checkActivityReminders } = require("./utils/activityReminder");


const app = express();

const frontendOrigin =
  process.env.FRONTEND_ORIGIN || "http://localhost:5173";

app.use(
  cors({
    origin: frontendOrigin,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));

// Registra en la terminal cada petición HTTP que recibe el backend.
app.use((request, response, next) => {
  console.log(
    `[Petición recibida]: ${request.method} ${request.url}`
  );

  // Permite que Express continúe buscando la ruta correspondiente.
  next();
});

app.use("/api/health", healthRoutes);
app.use("/api", postCuposRoutes);
app.use("/api", postLeaderboardRoutes);
app.use("/api", getCuposRoutes);
app.use("/api", getLeaderboardRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/history", historyRoutes);

// Confirma que el backend está ejecutándose.
app.get("/", (request, response) => {
  response.status(200).json({
    message: "PlayTico backend is running.",
  });
});


app.use("/api/organizer", organizerRoutes);
app.use("/api/admin", adminRoutes);

app.use("/api/actividades", createActivityRouter);
app.use("/api/actividades", buscarActividadRouter);
app.use("/api/actividades", getActivityRouter);
app.use("/api/actividades", createCommentRouter);
app.use("/api/actividades", cloneActivityRouter);
app.use("/api/actividades", joinUnjoinActivityRouter);

app.use("/api/social", socialRoutes);
app.use("/api/messages", messages);
app.use("/api/notifications", notificationRoutes);

setInterval(() => {
  checkActivityReminders()
    .catch(error => {
      console.error(
        "Error revisando recordatorios:",
        error
      );
    });
}, 60 * 1000);
// Responde 404 cuando ninguna ruta anterior coincide con la petición.
app.use((request, response) => {
  response.status(404).json({
    error: "Route not found",
  });
});

app.use(errorHandler);

module.exports = app;
