import { handleApiRequest, type WorkerEnv } from './api';

interface CloudflareWorkerEnv extends WorkerEnv {
  ASSETS: Fetcher;
}

export default {
  async fetch(
    request: Request,
    env: CloudflareWorkerEnv
  ): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }

    return env.ASSETS.fetch(request);
  },
};
