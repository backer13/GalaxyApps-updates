# GalaxyApps — USB-установщик для Starship 7

Для Geely Galaxy Starship 7 дорестайлинг, Android 9, P145 / IHU039G.
Для EX5 EM-i / Android 11 используйте [отдельный установщик](https://backer13.github.io/GalaxyApps-updates/galaxysplit-ex5/).

## Подключение и установка

1. Припаркуйте автомобиль, включите ADB на ГУ и подключите USB-кабель с передачей данных к порту ADB.
2. Откройте сайт в Chrome или Edge, нажмите «Подключить по USB», выберите ГУ и подтвердите ключ ADB на ГУ.
3. Выберите приложения каталога или свой APK. Нажмите кнопку установки. Для GalaxyBar и GalaxySplit из каталога установщик также запросит разрешения на камеру и доступ к файлам, если они заявлены в APK. Отказ ГУ будет показан в результате установки.

Если устройство не появляется в списке, проверьте порт, кабель и USB-драйвер ADB / WebUSB. Закройте другие программы, которые занимают USB-интерфейс ADB. На телефоне необходимы поддержка USB OTG и подходящий браузер.

Приложения обновляются с сохранением данных. APK должен иметь подходящие подпись и версию. Установщик не удаляет приложения для обхода конфликтов подписи и не получает root. Наличие Android 9 само по себе не гарантирует совместимость другого ГУ.

APK, размещённые в каталоге на нашем сайте, проверяются по размеру, SHA-256, имени пакета и версии. У записей по внешней ссылке манифест и совместимость Android проверяются после скачивания, SHA-256 рассчитывается перед передачей. Подпись проверяет Android при установке. Свой APK передаётся только на ГУ по USB и не загружается на публичный сайт.

GeelySound и YandexMusicLite взяты из релизов авторов без изменения и повторной подписи. По манифесту подходят для Android 9; фактическая работа на ГУ не проверена. Ссылки на релизы доступны в карточках. Для YandexMusicLite ссылки на исходники и лицензию опубликованной копии APK указаны в [каталоге](catalog.json), копия лицензии доступна [отдельным файлом](licenses/YandexMusicLite-GPL-3.0.txt).

## Пополнить каталог

1. В разделе «Пополнить каталог» заполните **Название** и **Ссылка**. Подойдёт ссылка HTTPS на APK или репозиторий GitHub с единственным APK в последнем релизе.
2. Нажмите «Скачать обновлённый каталог».
3. Замените `installer/catalog.json` в репозитории backer13/GalaxyApps-updates полученным файлом. Нужны права записи в репозиторий. Остальные записи сохранятся.
4. Дождитесь успешной публикации GitHub Pages. Приложение появится в общем каталоге.

Новая запись содержит автоматически созданный `id`, `name` и `url`. APK отдельно загружать в наш репозиторий не требуется. Если в релизе несколько APK, укажите прямую ссылку на нужный файл.

Некоторые источники запрещают скачивание APK из стороннего сайта (CORS). Тогда откройте ссылку в карточке, скачайте APK и выберите его в разделе «Свой APK», затем установите по USB.

Сторонние лицензии — в THIRD-PARTY.txt и licenses. Каталог в публичном репозитории — основной: при последующих обновлениях сохраняйте добавленные записи.

## Автоматические релизы GeelySound и YandexMusicLite

При открытии страницы сайт запрашивает последний стабильный релиз авторов на GitHub и показывает версию, размер и ссылку на APK. При ошибке GitHub карточка помечает версию как сохранённую.

GitHub Actions проверяет эти два приложения каждые 15 минут и обновляет копии APK на нашем сайте. Выполнение по расписанию может задерживаться GitHub. Перед публикацией проверяются размер, SHA-256 релиза (если GitHub его предоставляет), манифест и имя пакета. Номер версии, минимальный Android и ссылки на соответствующие исходники берутся из новой сборки/релиза.

Пока новая копия APK ещё не опубликована, сайт сообщает о синхронизации и не подменяет её старым файлом. Можно подождать и обновить страницу либо скачать новый APK по ссылке в карточке и установить через «Свой APK». Подключение остаётся только по USB.

## Stable and beta channels

GalaxySplit and GalaxyBar keep their public stable APK in the existing app fields. Optional `beta` holds only `file`, `version`, `versionCode`, `minSdk`, `bytes`, `sha256`. Stable is selected by default. Beta is available only when versionName differs and versionCode is higher. Equal versions disable the selector. Current stable: GalaxySplit 1.54 / 1055, GalaxyBar 1.71 / 97, confirmed by public versions.json.

For EVERY new test APK, raise BOTH versionName and versionCode above stable AND previous beta. Never replace a different build under an existing version. From this directory run `node scripts/add-beta.mjs galaxysplit PATH_TO_APK` (or `galaxybar`), then `node scripts/build.mjs` and channel/core/browser checks. Copy dist/ into GitHub/GalaxyApps-updates/installer/, commit and push to main, verify Pages. Sync the public catalog/assets into public/ before each new publication to preserve other updates. Do not update root versions.json or public release announcements when uploading beta. Promote stable only after the owner confirms public release; then remove beta or keep the equal version disabled. Android 11 EX5 is separate.
