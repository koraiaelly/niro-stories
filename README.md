# Niro Stories

A mobile-first editor for Instagram stories (1080 × 1920), built for the team of **Niro Pets Beauty Bar**, a dog grooming salon in Odesa. Staff make before/after stories, "free slots" announcements and promo posts right on their phones, from shared templates and stickers.

**Stack:** React 19 · TypeScript · Tailwind CSS 4 · Vite · Canvas 2D · Cloudflare Workers + KV

## What it does

- Photo layouts (1–4 photos, grid or tilted "polaroid" cards, free mode with crop handles)
- Pinch to zoom and move photos inside frames, rotate and scale layers with two fingers
- Captions with 8 styles (capsule, outline, wave…), text on an arc, wave or circle
- Freehand drawing with a "string" stabiliser and an eraser
- Tap a dog to outline it (MediaPipe interactive segmenter, runs on the phone; colour-based fallback offline)
- "Free slots" block: pick days and times, the cards lay themselves out
- Shared team library on the server: stickers, backgrounds, templates
- Undo/redo, export to a 1080 × 1920 JPEG and the phone's share sheet
- Sign-in for the team (HMAC-signed session cookie, one year)

## How it's built

| Part | Where |
| --- | --- |
| Editor engine (state, drawing, gestures, undo) | `app/src/engine/` |
| Interface (React components) | `app/src/components/` |
| Built app served as static files | `public/` (generated, do not edit by hand) |
| API: sign-in, stickers, backgrounds, templates | `functions/api/`, `lib/` |
| Worker entry point | `src/worker.js` |

The canvas engine is plain TypeScript that mutates its state for speed; React panels subscribe to it through a tiny external store (`useSyncExternalStore`). Story pixels stay the source of truth, so exported images match what the old version produced pixel for pixel.

## Develop

```bash
cd app
npm install
npm run dev        # http://localhost:5173, proxies /api to wrangler on :8787
npm run build      # type-check + build into ../public
```

Run the API locally from the repo root with `npx wrangler dev` and a `.dev.vars` file containing `APP_PASSWORD` and `AUTH_SECRET`.

History: v1 (October 2026) was a single vanilla-JS file; v2 (December 2026) is the same product rebuilt in React + TypeScript + Tailwind.

---

## Для салона: как это работает

Приложение работает как Cloudflare Worker `niro-stories`. Cloudflare сам выкатывает новую версию после каждого изменения в ветке `main`, примерно за минуту (ход сборки — в проекте на вкладке Deployments).

- `public/` — готовое приложение. Его собирают командой `npm run build` в папке `app/`, руками не правят.
- Стикеры, шаблоны и сохранённые фоны хранятся в Cloudflare KV, отдельно от кода. Обновление кода их не трогает.
- Пароль и секрет хранятся в Cloudflare как Secrets: Settings → Variables and Secrets.

### Чего не делать
- Не удалять хранилище `niro-stories` в Workers KV и не менять его id в `wrangler.jsonc`: только так можно потерять стикеры и шаблоны.
- Сменить пароль: поменяйте `APP_PASSWORD` и нажмите Deploy. Все телефоны выйдут, войти можно будет только с новым паролем.
- Выкинуть всех, не меняя пароль: поменяйте `AUTH_SECRET` и нажмите Deploy.

### Тестовые версии веток
- Каждая ветка, кроме `main`, собирается в отдельную тестовую версию (Cloudflare Worker Previews) со своим пустым хранилищем `niro-stories-preview`: данные салона там не видны и не меняются.
- Пароль тестовых версий задаётся в Cloudflare: Settings → Variables and secrets → вкладка Previews Base. Новый пароль получают только тестовые версии, созданные после его изменения.
