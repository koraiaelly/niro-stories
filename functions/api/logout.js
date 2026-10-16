import { clearedCookie, json } from '../../lib/auth.js';

export async function onRequestPost() {
  return json({ ok: true }, 200, { 'set-cookie': clearedCookie() });
}
