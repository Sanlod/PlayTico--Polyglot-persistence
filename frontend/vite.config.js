import { resolve } from "node:path";
import { defineConfig } from "vite";

const pages = [
  "login",
  "register",
  "activity",
  "create-activity",
  "profile",
  "social",
  "messages",
  "notifications",
  "leaderboard",
  "organizer",
  "admin",
];

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        ...Object.fromEntries(
          pages.map((page) => [page, resolve(import.meta.dirname, `pages/${page}.html`)])
        ),
      },
    },
  },
});
