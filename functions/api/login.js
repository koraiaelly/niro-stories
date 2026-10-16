import { json, sameText, sessionCookie, serverError } from '../../lib/auth.js';

export async function onRequestPost({ request, env }) {
  try {
    if (!env.APP_USER || !env.APP_PASSWORD) return json({ error: 'На сервере не заданы APP_USER и APP_PASSWORD' }, 500);
    let body;
    try { body = await request.json(); } catch { return json({ error: 'Неверный запрос' }, 400); }
    const userOk = await sameText(String(body.user || '').trim().toLowerCase(), env.APP_USER.trim().toLowerCase());
    const passOk = await sameText(String(body.password || ''), env.APP_PASSWORD);
    if (!(userOk && passOk)) {
      await new Promise((r) => setTimeout(r, 700)); // slows down guessing
      return json({ error: 'Неверный логин или пароль' }, 401);
    }
    return json({ ok: true }, 200, { 'set-cookie': await sessionCookie(env) });
  } catch (err) {
    return serverError(err);
  }
}
