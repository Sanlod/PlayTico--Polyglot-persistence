const { getDatabase } = require("../config/mongodb");
const { getValkey } = require("../config/valkey");
const { createNotification } = require("./createNotification");

async function checkActivityReminders() {
  const mongodb = getDatabase();
  const valkey = getValkey();

  console.log("Revisando recordatorios de actividades...");

  const now = new Date();
  const oneHourLater = new Date(
    now.getTime() + 60 * 60 * 1000
  );

  const activities = await mongodb
    .collection("activities")
    .find({})
    .toArray();

  console.log("Actividades encontradas:", activities.length);

  for (const activity of activities) {
    const activityDate = new Date(activity.date);

    console.log(
      "Actividad:",
      activity.name,
      "| Fecha:",
      activity.date,
      "| Convertida:",
      activityDate
    );

    if (isNaN(activityDate.getTime())) {
      console.log("Fecha inválida, se ignora");
      continue;
    }

    if (
      activityDate >= now &&
      activityDate <= oneHourLater
    ) {
      console.log(
        "Actividad dentro de la próxima hora:",
        activity.name
      );

      const inscritos = await mongodb
        .collection("inscripciones")
        .find({
          actividad: activity._id.toString()
        })
        .toArray();

      console.log(
        "Inscritos encontrados:",
        inscritos.length
      );

      for (const inscripcion of inscritos) {
        const reminderKey =
          `reminder:${activity._id}:${inscripcion.usuario}`;

        const alreadySent =
          await valkey.get(reminderKey);

        if (!alreadySent) {
          await createNotification(
            inscripcion.usuario,
            "activity_reminder",
            `Tu actividad "${activity.name}" comienza en menos de una hora`,
            activity._id.toString()
          );

          console.log(
            "Recordatorio creado para:",
            inscripcion.usuario
          );

          await valkey.set(
            reminderKey,
            "sent",
            "EX",
            7200
          );
        }
      }
    }
  }
}

module.exports = {
  checkActivityReminders
};