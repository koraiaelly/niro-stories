import { isAuthed, json, unauthorized, serverError, noStore, listKeys } from '../../lib/auth.js';

const TYPES = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' };
const MAX = 4 * 1024 * 1024;
const ID = /^[0-9a-f-]{36}\.(png|webp|jpg)$/;

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const keys = await listKeys(env, 'sticker:');
    keys.sort((a, b) => (a.metadata?.created || 0) - (b.metadata?.created || 0));
    return json({ stickers: keys.map((k) => ({ id: k.name.slice(8) })) });
  } catch (err) {
    return serverError(err);
  }
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const type = (request.headers.get('content-type') || '').split(';')[0].trim();
    const ext = TYPES[type];
    if (!ext) return json({ error: 'Нужен файл PNG, WEBP или JPG' }, 415);
    const body = await request.arrayBuffer();
    if (!body.byteLength) return json({ error: 'Файл пустой' }, 400);
    if (body.byteLength > MAX) return json({ error: 'Файл больше 4 МБ' }, 413);
    const id = `${crypto.randomUUID()}.${ext}`;
    await env.STORE.put(`sticker:${id}`, body, { metadata: { type, created: Date.now() } });
    return json({ sticker: { id } }, 201);
  } catch (err) {
    return serverError(err);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const id = new URL(request.url).searchParams.get('id') || '';
    if (!ID.test(id)) return json({ error: 'Неверный стикер' }, 400);
    await env.STORE.delete(`sticker:${id}`);
    return new Response(null, { status: 204 });
  } catch (err) {
    return serverError(err);
  }
}
