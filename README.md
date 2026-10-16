# Niro Сторис

Мобильный редактор сторис для Niro Pets Beauty Bar на Cloudflare Pages.

- `public/` — само приложение (одна страница и иконка).
- `functions/api/` — серверная часть: вход, стикеры, шаблоны.
- `lib/` — общий код для серверной части.
- `tools/` — скрипт, которым приложение собирается из версии в Claude (вам не нужен).

Стикеры и шаблоны хранятся в хранилище Cloudflare KV, отдельно от кода. Новая загрузка кода их не трогает.

## Первая публикация (всё в браузере)

### 1. GitHub: создать репозиторий и загрузить файлы

1. На github.com справа вверху нажмите **+ → New repository**.
2. Название: `niro-stories`. Выберите **Private**. Остальное не трогайте и нажмите **Create repository**.
3. На странице нового репозитория нажмите ссылку **uploading an existing file**.
4. Распакуйте архив на компьютере, откройте папку `niro-cf` и перетащите **всё её содержимое** (папки `public`, `functions`, `lib`, `tools` и файл `README.md`) в окно браузера. Перетаскивайте содержимое, а не саму папку `niro-cf`.
5. Внизу нажмите **Commit changes**.

### 2. Cloudflare: хранилище

1. На dash.cloudflare.com откройте **Storage & Databases → KV** (или **Workers KV**).
2. Нажмите **Create** (Create namespace), назовите `niro-store` и создайте.

### 3. Cloudflare: проект

1. Откройте **Workers & Pages → Create**, выберите вкладку **Pages** и пункт **Import an existing Git repository** (Connect to Git).
2. Подключите GitHub, когда попросит, и выберите репозиторий `niro-stories`.
3. В настройках сборки:
   - Framework preset: **None**
   - Build command: оставьте **пустым**
   - Build output directory: **`public`**
4. Нажмите **Save and Deploy**. Первая сборка пройдёт, но вход пока работать не будет: нужно сделать шаг 4.

### 4. Cloudflare: подключить хранилище и пароль

В проекте откройте **Settings**.

1. **Bindings → Add → KV namespace**:
   - Variable name: **`STORE`** (именно так, большими буквами)
   - KV namespace: **`niro-store`**
2. **Variables and Secrets → Add**, три переменные:

   | Имя | Тип | Значение |
   |---|---|---|
   | `APP_USER` | Text | `niro` |
   | `APP_PASSWORD` | Secret | `lapka-4827-groom` (или свой) |
   | `AUTH_SECRET` | Secret | длинная случайная строка (готовая есть в сообщении от Claude) |

3. Откройте **Deployments**, у последней сборки нажмите **⋯ → Retry deployment**. Настройки применяются только к новой сборке.

Готово: откройте адрес вида `niro-stories.pages.dev` и войдите.

## Как обновлять

1. В репозитории на GitHub нажмите **Add file → Upload files**.
2. Перетащите новые файлы. Файлы с теми же именами заменятся.
3. Нажмите **Commit changes**. Cloudflare сам соберёт и выкатит новую версию примерно за минуту.

Шаблоны, стикеры и вход при этом сохраняются.

## Чего не делать

- **Не удалять** хранилище `niro-store` и **не отвязывать** его от проекта: только так можно потерять стикеры и шаблоны.
- **Сменить пароль:** поменяйте `APP_PASSWORD` и сделайте Retry deployment. Все телефоны выйдут, войти можно будет только с новым паролем.
- **Выкинуть всех, не меняя пароль:** поменяйте `AUTH_SECRET` и сделайте Retry deployment.
