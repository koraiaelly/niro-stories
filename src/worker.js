// Entry point when the app runs as a Cloudflare Worker with static assets.
// Pages and parts of /api share the same handlers in functions/api.
import * as login from '../functions/api/login.js';
import * as logout from '../functions/api/logout.js';
import * as me from '../functions/api/me.js';
import * as stickers from '../functions/api/stickers.js';
import * as file from '../functions/api/file.js';
import * as templates from '../functions/api/templates.js';
import * as settings from '../functions/api/settings.js';
import * as backgrounds from '../functions/api/backgrounds.js';

const routes = { login, logout, me, stickers, file, templates, settings, backgrounds };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const mod = routes[url.pathname.slice(5)];
      if (!mod) return new Response('Not found', { status: 404 });
      const method = request.method[0] + request.method.slice(1).toLowerCase();
      const handler = mod[`onRequest${method}`];
      if (!handler) return new Response('Method not allowed', { status: 405 });
      return handler({ request, env });
    }
    return env.ASSETS.fetch(request);
  },
};
