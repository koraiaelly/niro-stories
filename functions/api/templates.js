import { isAuthed, json, unauthorized, serverError, noStore, listKeys } from '../../lib/auth.js';

const MAX_BYTES = 300 * 1024;
const ID = /^[0-9a-f-]{36}$/;
const key = (id) => `tpl:${id}`;

function clean(body) {
  const name = String(body?.name || '').trim().slice(0, 60) || 'Шаблон';
  const scene = body?.scene;
  if (!scene || typeof scene !== 'object' || !Array.isArray(scene.layers)) return null;
  return { name, scene };
}

async function save(env, template) {
  const text = JSON.stringify(template);
  if (new TextEncoder().encode(text).length > MAX_BYTES) return json({ error: 'Шаблон слишком большой' }, 413);
  await env.STORE.put(key(template.id), text);
  return null;
}

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const keys = await listKeys(env, 'tpl:');
    const templates = (await Promise.all(keys.map((k) => env.STORE.get(k.name, { type: 'json' }).catch(() => null)))).filter(Boolean);
    templates.sort((a, b) => a.created - b.created);
    return json({ templates });
  } catch (err) {
    return serverError(err);
  }
}

export async function onRequestPost({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const data = clean(await request.json().catch(() => null));
    if (!data) return json({ error: 'Неверные данные шаблона' }, 400);
    const now = Date.now();
    const template = { id: crypto.randomUUID(), ...data, created: now, updated: now };
    const tooBig = await save(env, template); if (tooBig) return tooBig;
    return json({ template }, 201);
  } catch (err) {
    return serverError(err);
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const id = new URL(request.url).searchParams.get('id') || '';
    if (!ID.test(id)) return json({ error: 'Неверный шаблон' }, 400);
    const data = clean(await request.json().catch(() => null));
    if (!data) return json({ error: 'Неверные данные шаблона' }, 400);
    const current = await env.STORE.get(key(id), { type: 'json' });
    if (!current) return json({ error: 'Шаблон уже удалён' }, 404);
    const template = { ...current, ...data, updated: Date.now() };
    const tooBig = await save(env, template); if (tooBig) return tooBig;
    return json({ template });
  } catch (err) {
    return serverError(err);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const id = new URL(request.url).searchParams.get('id') || '';
    if (!ID.test(id)) return json({ error: 'Неверный шаблон' }, 400);
    await env.STORE.delete(key(id));
    return new Response(null, { status: 204 });
  } catch (err) {
    return serverError(err);
  }
}
