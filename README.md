# Basecamp FF extension (local MVP)

Минимальное Firefox-расширение для локальной разработки:
- грузится на `basecamp.com` и `*.basecamp.com`;
- пишет `hello world` в консоль страницы.

## Как запустить локально

1. Откройте Firefox и перейдите на `about:debugging#/runtime/this-firefox`.
2. Нажмите **Load Temporary Add-on...**
3. Выберите файл `manifest.json` из этой папки:
   - `/Users/romanyanke/localhost/basecamp-ff/manifest.json`
4. Откройте любой Basecamp URL, например:
   - `https://basecamp.com`
5. Откройте DevTools Console на странице и проверьте сообщение:
   - `[basecamp-ff-hotkeys] hello world`

## Хоткей MVP

- `?` показывает/скрывает help-оверлей со всеми доступными командами.
- `Esc` глобально снимает фокус с активного поля (например, чат-инпута) и возвращает управление хоткеям.
- `g`, затем `h` (в течение ~1.2 сек) открывает:
  - `https://<текущий-host>/<accountId>/my/readings`
- `g`, затем `d` (в течение ~1.2 сек) открывает Home:
  - `https://<текущий-host>/<accountId>/projects`
- На страницах со списком уведомлений (`article`):
  - видимые `article` получают лейблы `1..9,0` (только первые 10 видимых).
  - `<цифра>` (`1..9,0`) отмечает уведомление прочитанным (если есть `Mark as read`) и открывает ссылку из соответствующего `article`.
  - лейблы пересчитываются при скролле.
- `accountId` берется динамически из текущего URL (первый числовой сегмент пути).
- В `input/textarea/select/contenteditable` хоткей не срабатывает.
