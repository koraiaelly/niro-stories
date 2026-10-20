import { isAuthed, json, unauthorized, serverError, noStore, listKeys } from './auth.js';

const TYPES = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' };
export const IMAGE_ID = /^[0-9a-f-]{36}\.(png|webp|jpg)$/;

// One kind of saved image (stickers, backgrounds) kept in KV under `${prefix}${id}`.
export function imageHandlers(prefix, listName, max) {
  return {
    async onRequestGet({ request, env }) {
      if (!(await isAuthed(request, env))) return unauthorized();
      try {
        const missing = noStore(env); if (missing) return missing;
        const keys = await listKeys(env, prefix);
        keys.sort((a, b) => (a.metadata?.created || 0) - (b.metadata?.created || 0));
        return json({ [listName]: keys.map((k) => ({ id: k.name.slice(prefix.length) })) });
      } catch (err) { return serverError(err); }
    },
    async onRequestPost({ request, env }) {
      if (!(await isAuthed(request, env))) return unauthorized();
      try {
        const missing = noStore(env); if (missing) return missing;
        const type = (request.headers.get('content-type') || '').split(';')[0].trim();
        const ext = TYPES[type];
        if (!ext) return json({ error: 'Нужен файл PNG, WEBP или JPG' }, 415);
        const body = await request.arrayBuffer();
        if (!body.byteLength) return json({ error: 'Файл пустой' }, 400);
        if (body.byteLength > max) return json({ error: `Файл больше ${Math.round(max / 1048576)} МБ` }, 413);
        const id = `${crypto.randomUUID()}.${ext}`;
        await env.STORE.put(`${prefix}${id}`, body, { metadata: { type, created: Date.now() } });
        return json({ item: { id } }, 201);
      } catch (err) { return serverError(err); }
    },
    async onRequestDelete({ request, env }) {
      if (!(await isAuthed(request, env))) return unauthorized();
      try {
        const missing = noStore(env); if (missing) return missing;
        const id = new URL(request.url).searchParams.get('id') || '';
        if (!IMAGE_ID.test(id)) return json({ error: 'Неверный файл' }, 400);
        await env.STORE.delete(`${prefix}${id}`);
        return new Response(null, { status: 204 });
      } catch (err) { return serverError(err); }
    },
  };
}
