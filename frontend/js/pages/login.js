import { loginUser } from "../api.js";
import { toast } from "../components/toast.js";

// Envía las credenciales y redirige al perfil al iniciar sesión.
export function init() {
  const form = document.querySelector("#login-form");
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form));
    button.disabled = true;

    try {
      await loginUser(data);
      toast("Sesión iniciada correctamente.");
      setTimeout(() => {
        window.location.href = "profile.html";
      }, 500);
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  });
}
