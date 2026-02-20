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

## Что дальше

Следующий шаг: добавить обработчик клавиш и минимальный роутинг для одной команды (например, `g+h`).
