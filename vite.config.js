import { defineConfig } from "vite";
import fs from "node:fs";
import path from "node:path";

const DEBUG_LOG = path.resolve(__dirname, ".cursor/debug-d349f5.log");

export default defineConfig({
  server: {
    port: 3005,
    strictPort: true,
    open: false,
    // Allow iPhone on LAN to reach the debug ingest via same origin
    host: true,
  },
  plugins: [
    {
      name: "agent-debug-ingest",
      configureServer(server) {
        server.middlewares.use("/__agent_debug", (req, res, next) => {
          if (req.method !== "POST") return next();
          let body = "";
          req.on("data", (chunk) => {
            body += chunk;
          });
          req.on("end", () => {
            try {
              fs.mkdirSync(path.dirname(DEBUG_LOG), { recursive: true });
              const line = body.trim().endsWith("}") ? body.trim() : JSON.stringify({ raw: body });
              fs.appendFileSync(DEBUG_LOG, line + "\n");
            } catch (err) {
              console.error("[agent-debug]", err);
            }
            res.statusCode = 204;
            res.end();
          });
        });
      },
    },
  ],
});
