import { isAuthed, json, unauthorized, serverError, noStore } from '../../lib/auth.js';

// Team-wide settings: which built-in templates were deleted.
const KEY = 'settings:templates';

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const s = (await env.STORE.get(KEY, { type: 'json' })) || {};
    return json({ hiddenBase: Array.isArray(s.hiddenBase) ? s.hiddenBase : [] });
  } catch (err) {
    return serverError(err);
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const body = await request.json().catch(() => null);
    const list = Array.isArray(body?.hiddenBase) ? body.hiddenBase.filter((x) => typeof x === 'string' && x.length < 40).slice(0, 100) : null;
    if (!list) return json({ error: 'Неверные данные' }, 400);
    await env.STORE.put(KEY, JSON.stringify({ hiddenBase: list }));
    return json({ hiddenBase: list });
  } catch (err) {
    return serverError(err);
  }
}
