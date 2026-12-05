import { registerUser } from "../api.js";
import { toast } from "../components/toast.js";

// Registra la cuenta y dirige al usuario hacia el inicio de sesión.
export function init() {
  const form = document.querySelector("#register-form");
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const data = Object.fromEntries(new FormData(form));

    const fileInput = document.querySelector("#avatar-file");
    if (fileInput && fileInput.files.length > 0) {
      try {
         data.avatar = await convertirABase64(fileInput.files[0]); 
      } catch(e) {
         toast("Error al procesar la foto");
         return; 
      }
    }

    button.disabled = true;

    try {
      const result = await registerUser(data);
      toast(result.message || "Cuenta creada correctamente.");
      form.reset();
      setTimeout(() => {
        window.location.href = "login.html";
      }, 900);
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  });
}

function convertirABase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });
}
