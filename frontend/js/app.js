import { renderShell, updateSessionNavigation } from "./components/shell.js";
import { toast } from "./components/toast.js";

const body = document.body;
const page = body.dataset.page;

const pageLoaders = {
  home: () => import("./pages/home.js"),
  activity: () => import("./pages/activity.js"),
  admin: () => import("./pages/admin.js"),
  create: () => import("./pages/create-activity.js"),
  leaderboard: () => import("./pages/leaderboard.js"),
  login: () => import("./pages/login.js"),
  messages: () => import("./pages/messages.js"),
  organizer: () => import("./pages/organizer.js"),
  profile: () => import("./pages/profile.js"),
  register: () => import("./pages/register.js"),
  social: () => import("./pages/social.js"),
};

// Prepara la estructura común y carga solo la lógica de la página actual.
async function bootstrap() {
  renderShell();

  if (!body.classList.contains("auth-body")) {
    updateSessionNavigation();
  }

  const loadPage = pageLoaders[page];
  if (!loadPage) return;

  const pageModule = await loadPage();
  await pageModule.init();
}

bootstrap().catch((error) => {
  console.error("No se pudo iniciar la página:", error);
  toast(error.message || "No se pudo cargar esta página.");
});
