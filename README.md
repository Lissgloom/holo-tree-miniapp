# Holo Tree

[Открыть ёлку](https://lissgloom.github.io/holo-tree-miniapp/)

Поверните ёлку в сторону и дважды нажмите на шарик. Внутри спрятано пожелание.
Можно листать карточки стрелками, менять подсветку и включить тихий звон.
Когда откроете все двадцать шариков, закройте карточку, чтобы увидеть салют.

![Ёлка в режиме Cyber Ice](docs/screenshots/hero-cyber-ice.png)

| На телефоне | Rose Quartz | Место для фото | Место для видео |
| --- | --- | --- | --- |
| ![Мобильный вид](docs/screenshots/mobile-view.png) | ![Настроения](docs/screenshots/mood-presets.png) | ![Фото](docs/screenshots/modal-photo-placeholder.png) | ![Видео](docs/screenshots/modal-video-placeholder.png) |

## Запуск

Нужны Node.js 22.12+ и npm. Выполните `npm ci` и `npm run dev`, затем откройте адрес из терминала.
Для проверки релиза выполните `npm run build`, `npm test` и `npm run preview`.
Статический сайт собирается в `dist/`.

## Свои пожелания и файлы

В демо можно нажать на пунктирную рамку и выбрать фото или видео с устройства.
Файл остаётся в браузере до смены или закрытия карточки.

Для постоянной версии сделайте отдельную локальную копию без привязки к публичному репозиторию.

1. В [appConfig.js](src/config/appConfig.js) задайте `dedication` и переключите `templateMode` на `false`.
2. Положите изображения JPEG, PNG, WebP или ролики MP4 в `public/media/`.
3. В [ornamentsData.js](src/config/ornamentsData.js) отредактируйте пожелания и добавьте каждому медиа путь `src`.
   Для фото подойдёт `media: { type: 'image', src: './media/winter.jpg' }`,
   для ролика `media: { type: 'video', src: './media/snow.mp4' }`. Для текста оставьте `media: null`.
4. Пересоберите сайт. Всё из `public/` попадёт в `dist/`, поэтому для личных файлов нужен хостинг с проверкой доступа.

## Telegram Mini App

Разместите содержимое `dist/` по HTTPS. В [BotFather](https://t.me/BotFather) выберите своего бота через `/setmenubutton`,
укажите адрес и подпись кнопки. Проверьте запуск в Telegram и воспроизведение видео.
Подробности есть в [документации Telegram](https://core.telegram.org/bots/webapps#launching-mini-apps-from-the-menu-button).
Токен бота этому сайту не нужен.

GitHub Pages публикует только шаблон из `main`. Сборка с постоянными медиа не пройдёт проверку публикации.
