import {
  defineConfig,
  loadEnv,
  type Plugin,
  type ViteDevServer,
  type PreviewServer,
} from "vite";
import { TLSSocket } from "node:tls";
import react from "@vitejs/plugin-react";
import { issueSession } from "./netlify/functions/voice-session";
function tokenEndpoint(env: Record<string, string | undefined>): Plugin {
  function install(server: ViteDevServer | PreviewServer) {
    server.middlewares.use("/api/voice-session", async (req, res) => {
      try {
        let body = "";
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 1024) {
            res.statusCode = 413;
            res.end();
            return;
          }
        }
        const method = req.method || "GET";
        const protocol = req.socket instanceof TLSSocket ? "https" : "http";
        const response = await issueSession(
          new Request(
            protocol + "://" + req.headers.host + "/api/voice-session",
            {
              method,
              headers: { origin: req.headers.origin ?? "" },
              body: method === "POST" ? body : undefined,
            },
          ),
          env,
        );
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      } catch {
        res.statusCode = 500;
        res.end();
      }
    });
  }
  return {
    name: "local-voice-session",
    configureServer: install,
    configurePreviewServer: install,
  };
}
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tokenEndpoint({
      ...loadEnv(mode, process.cwd(), "GEMINI_"),
      ...process.env,
    }),
  ],
}));
