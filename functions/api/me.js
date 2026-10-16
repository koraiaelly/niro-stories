import { isAuthed, json, unauthorized, serverError } from '../../lib/auth.js';

export async function onRequestGet({ request, env }) {
  try {
    return (await isAuthed(request, env)) ? json({ ok: true }) : unauthorized();
  } catch (err) {
    return serverError(err);
  }
}
