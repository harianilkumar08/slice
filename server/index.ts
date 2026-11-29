/** Production server: serves the built app and the /api route. `npm run build && npm start` */
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { apiMiddleware } from "./api.ts";

try {
  process.loadEnvFile?.(".env");
} catch {
  /* no .env file is fine */
}

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, "../dist");
const app = express();
app.use("/api", (req, res, next) => void apiMiddleware(req, res, next));
app.use(express.static(dist));
app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, "index.html")));
const port = Number(process.env.PORT) || 8787;
app.listen(port, () => console.log(`Slice running on http://localhost:${port}`));
