// Shared helpers for the Pages Functions: sign-in cookie, JSON responses.
const COOKIE = 'niro_session';
const YEAR = 60 * 60 * 24 * 365;
const enc = new TextEncoder();

function b64url(buf) {
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmac(env, value) {
  if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 16) throw new Error('AUTH_SECRET is missing or shorter than 16 characters');
  const key = await crypto.subtle.importKey('raw', enc.encode(env.AUTH_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  // the password is part of the signature, so changing APP_PASSWORD signs everyone out
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(`${value}:${env.APP_PASSWORD || ''}`)));
}

async function digest(text) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(text))));
}

// compares two strings without leaking where they differ
export async function sameText(a, b) {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export async function sessionCookie(env) {
  const exp = Date.now() + YEAR * 1000;
  return `${COOKIE}=${exp}.${await hmac(env, String(exp))}; Path=/; Max-Age=${YEAR}; HttpOnly; Secure; SameSite=Lax`;
}

export const clearedCookie = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;

export async function isAuthed(request, env) {
  const m = (request.headers.get('cookie') || '').match(/(?:^|;\s*)niro_session=([^;]+)/);
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return sameText(sig, await hmac(env, exp));
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export const unauthorized = () => json({ error: 'Нужно войти' }, 401);

export function serverError(err) {
  console.error(err);
  return json({ error: 'Ошибка на сервере. Попробуйте ещё раз через минуту.' }, 500);
}

export function noStore(env) {
  return env.STORE ? null : json({ error: 'К проекту не подключено хранилище STORE (KV)' }, 500);
}

export async function listKeys(env, prefix) {
  const keys = [];
  let cursor;
  do {
    const page = await env.STORE.list({ prefix, cursor });
    keys.push(...page.keys);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return keys;
}
