import { defineConfig, loadEnv, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { handleApiRequest, type WorkerEnv } from './worker/api';

function localApiBridgePlugin(): Plugin {
  return {
    name: 'vellum-drift-local-api',
    configureServer(server) {
      const envVars = loadEnv(server.config.mode, process.cwd(), '');

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        try {
          const origin = `http://${req.headers.host || 'localhost:5173'}`;
          const url = new URL(req.url, origin);

          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
          }
          const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;

          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') {
              headers.set(key, value);
            } else if (Array.isArray(value)) {
              headers.set(key, value.join(', '));
            }
          }

          const webRequest = new Request(url.toString(), {
            method: req.method || 'GET',
            headers,
            body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
          });

          const workerEnv: WorkerEnv = {
            CLOUDFLARE_ACCOUNT_ID:
              envVars.CLOUDFLARE_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID,
            CLOUDFLARE_API_TOKEN:
              envVars.CLOUDFLARE_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN,
            WORKERS_AI_MODEL:
              envVars.WORKERS_AI_MODEL || process.env.WORKERS_AI_MODEL,
            GEOAPIFY_API_KEY:
              envVars.GEOAPIFY_API_KEY || process.env.GEOAPIFY_API_KEY,
            ROUTING_API_URL:
              envVars.ROUTING_API_URL || process.env.ROUTING_API_URL,
          };

          const webResponse = await handleApiRequest(webRequest, workerEnv);
          res.statusCode = webResponse.status;
          webResponse.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const buf = Buffer.from(await webResponse.arrayBuffer());
          res.end(buf);
        } catch {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              code: 'LOCAL_BRIDGE_ERROR',
              message: 'The local server could not complete that request. Try again.',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [svelte(), localApiBridgePlugin()],
  build: {
    target: 'es2022',
  },
});
