import { isAuthed, unauthorized, serverError, noStore } from '../../lib/auth.js';

// Serves a sticker image to signed-in team members only.
export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const id = new URL(request.url).searchParams.get('id') || '';
    if (!/^[0-9a-f-]{36}\.(png|webp|jpg)$/.test(id)) return new Response('Not found', { status: 404 });
    const { value, metadata } = await env.STORE.getWithMetadata(`sticker:${id}`, { type: 'arrayBuffer' });
    if (!value) return new Response('Not found', { status: 404 });
    return new Response(value, {
      headers: {
        'content-type': metadata?.type || 'image/png',
        // sticker ids are random and never reused, so the phone can keep them
        'cache-control': 'private, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    return serverError(err);
  }
}
