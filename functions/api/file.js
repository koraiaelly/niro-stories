import { isAuthed, unauthorized, serverError, noStore } from '../../lib/auth.js';
import { IMAGE_ID } from '../../lib/images.js';

// Serves a saved sticker or background to signed-in team members only.
const PREFIX = { sticker: 'sticker:', bg: 'bg:' };

export async function onRequestGet({ request, env }) {
  if (!(await isAuthed(request, env))) return unauthorized();
  try {
    const missing = noStore(env); if (missing) return missing;
    const url = new URL(request.url);
    const id = url.searchParams.get('id') || '';
    const prefix = PREFIX[url.searchParams.get('kind') || 'sticker'];
    if (!prefix || !IMAGE_ID.test(id)) return new Response('Not found', { status: 404 });
    const { value, metadata } = await env.STORE.getWithMetadata(`${prefix}${id}`, { type: 'arrayBuffer' });
    if (!value) return new Response('Not found', { status: 404 });
    return new Response(value, {
      headers: {
        'content-type': metadata?.type || 'image/png',
        // ids are random and never reused, so the phone can keep them
        'cache-control': 'private, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    return serverError(err);
  }
}
