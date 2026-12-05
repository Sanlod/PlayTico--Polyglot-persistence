import { getProfile } from "../api.js";
import { updateHealth } from "../components/health.js";
import { toast } from "../components/toast.js";
import { initActivityPanel, loadActivities } from "./admin/activities.js";
import { initAuditPanel, loadAudit } from "./admin/audit.js";
import { initUserPanel, loadUsers } from "./admin/users.js";

function initTabs() {
  document.querySelectorAll("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll("[data-tab]").forEach((item) => {
        item.classList.remove("active");
      });
      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.classList.remove("active");
      });
      button.classList.add("active");
      document.querySelector(`#${button.dataset.tab}`).classList.add("active");
    });
  });
}

export async function init() {
  updateHealth();
  initTabs();
  initAuditPanel();

  try {
    const { user } = await getProfile();

    if (user.role !== "admin") {
      toast("Esta sección requiere una cuenta administradora.");
      window.setTimeout(() => {
        window.location.href = "../index.html";
      }, 700);
      return;
    }

    initUserPanel(String(user.id), loadAudit);
    initActivityPanel(loadAudit);
    await Promise.all([loadUsers(), loadActivities(), loadAudit()]);
  } catch (error) {
    toast(error.message);

    if (error.status === 401 || error.status === 403) {
      window.setTimeout(() => {
        window.location.href = "./login.html";
      }, 700);
    }
  }
}
