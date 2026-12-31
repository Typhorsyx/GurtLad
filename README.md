# Song Editor

[English](#english) · [Українська](#українська)

## English

A song editor with chords for Windows (Electron), Android (Capacitor) and the web (PWA). Repository: `Typhorsyx/Song-editor`, branch `main`. The version is set in `package.json`. How to install the app: [INSTALL.md](INSTALL.md).

### What works where
| Platform | Songs and remark translation | Google sign-in and song sharing |
|---|---|---|
| Windows (exe) | yes, offline | yes (sign-in opens in your regular browser) |
| Android (apk) | yes, offline | yes (release build only) |
| PWA in a browser | yes, offline after the first visit | yes |

Songs are stored on the device (`localStorage`), audio and automatic backups in IndexedDB. Export regularly. If stored data turns out to be damaged, the app keeps the original, repairs what it can, and lets you save the original from Songs → Backups.

### Structure
- The web files are in the root: `index.html`, `style.css`, `app.js`, `cloud.js`, `translate.js`, `ai-import.js`, `backup.js`, `errors.js`, `pwa.js`, `sw.js`, `fonts/`. Edit only these.
- `app/` (for the exe) and `www/` (for the apk) are generated from the root by `sync-app.js` and `sync-web.js`. They are not in git.
- `main.js` is the Electron shell (CSP, permissions, path protection). `android/` is the Capacitor project. `android-bridge.js` saves exports on Android.
- `firebase-sdk.js` is built from `sdk/entry.js` (`npm run build:sdk`). `firestore.rules` holds the database rules.
- `tests/check.js` checks files and settings, `tests/logic.js` the app logic (jsdom), `tests/cloud.js` the cloud code.

### Commands (Windows PowerShell, project folder)
    npm install            # once, installs dependencies
    npm start              # open the app window (Electron)
    npm test               # sync app/ and www/ and run all checks
    npm run sync:all       # only copy the root into app/ and www/
    npm run dist           # build the exe installer into dist/
    npm run cap            # sync www/ into the Android project
    npm run open           # open the project in Android Studio
    npm run clean          # delete everything that can be rebuilt (npm run clean -- --dry: only list it)

### Releasing a version
    npm run release -- patch      # or minor, major, or an exact version: npm run release -- 2.6.0
`git status` must be clean first. The script raises the version in `package.json`, `package-lock.json`, `android/app/build.gradle` (versionName and versionCode) and in the `sw.js` cache name, commits `Release vX.Y.Z`, tags it and pushes. The tag starts `.github/workflows/release.yml`: tests, then `Song-Editor-X-setup.exe`, `Song-Editor-X-portable.exe` and `Song-Editor-X.apk`, then publishing to Releases. If a test or a build fails, nothing is published. The "Run workflow" button only builds the files into Artifacts.

If the release did not appear: Actions, latest run, the red step. To retry: "Re-run jobs". To delete a wrong tag: `git tag -d v2.5.0; git push origin :refs/tags/v2.5.0`.

### Android signing
A release is signed with your key from the repository secrets (Settings, Secrets and variables, Actions): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Without them the workflow does not publish a release. Keep `release.jks` outside the repository, in several places: if you lose it, you cannot update the app. Test builds without a tag are signed with the debug key from the repository and are not published. To turn the key file into base64: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("release.jks"))`.

Sign-in in the APK goes through the system account picker. Google accepts only a key whose SHA-1 is added in Firebase (Project settings, Song Editor Android): that is the release key. Do not add the debug key, it is in the repository. After changing fingerprints, download a new `android/app/google-services.json`.

### Windows
Sign-in from the exe opens in your regular browser. It needs an OAuth client of type **Desktop app** (Google Cloud → APIs & Services → Credentials, project `song-editor-d40e8`). Put the downloaded JSON in the project root as `google-desktop.json` (it is not committed), and its content into the repository secret `GOOGLE_DESKTOP_JSON`.

The app is not code-signed. On the first run of the installer, SmartScreen shows "Windows protected your PC": "More info", "Run anyway". The installed version updates itself from GitHub Releases; the portable one does not.

### Firebase (cloud and song sharing)
- Rules: `firestore.rules`, published in the Firebase console (Firestore Database, Rules) or with `firebase deploy --only firestore:rules`.
- Sent songs (`shares`) live for 30 days, field `expireAt`. A Firestore TTL policy needs the paid Blaze plan, so it is not used: the app deletes expired songs itself (`cloud.js`: the recipient when opening the inbox, the sender at sign-in). Nothing to enable in the console.
- To change the SDK version: `npm install`, `npm run build:sdk`, `npm run sync:all`.

### Development rules
- Add a new web file to the lists in `sync-app.js`, `sync-web.js` and `sw.js`; `npm test` will remind you.
- No inline scripts or `onclick="..."` in `index.html`: the CSP blocks them.
- Update dependencies one at a time and run `npm test` after each.

### Publishing the PWA (GitHub Pages)
- Deployment is done by `.github/workflows/pages.yml`: on every push to `main` it runs `npm test`, and only if everything passes it publishes the web files (`scripts/build-pages.js`, the list comes from `sw.js`). Tests, `android/`, `scripts/` and `firestore.rules` are not published.
- Enable once: GitHub → repository → Settings → Pages → Build and deployment → Source: **GitHub Actions**.
- `tests/cloud.js` checks `cloud.js` against a fake Firebase (sync, deletions, sharing, expiry by server time). It does not check the Firestore rules.
- `npm run release` runs `npm test` itself and works only from the `main` branch.

## Українська

Редактор пісень з акордами: Windows (Electron), Android (Capacitor) і веб/PWA. Репозиторій: `Typhorsyx/Song-editor`, гілка `main`. Версія записана в `package.json`. Як встановити застосунок: [INSTALL.md](INSTALL.md).

### Де що працює
| Платформа | Пісні та переклад ремарок | Вхід через Google і обмін піснями |
|---|---|---|
| Windows (exe) | так, офлайн | так (вхід відкривається у звичайному браузері) |
| Android (apk) | так, офлайн | так (лише в релізній збірці) |
| PWA в браузері | так, офлайн після першого відкриття | так |

Пісні зберігаються на пристрої (`localStorage`), аудіо та автоматичні копії в IndexedDB. Регулярно робіть експорт. Якщо збережені дані пошкоджені, застосунок залишає оригінал, виправляє те, що можна, і дає зберегти оригінал через Пісні → Резервні копії.

### Структура
- Веб-файли лежать у корені: `index.html`, `style.css`, `app.js`, `cloud.js`, `translate.js`, `ai-import.js`, `backup.js`, `errors.js`, `pwa.js`, `sw.js`, `fonts/`. Редагуйте лише їх.
- `app/` (для exe) і `www/` (для apk) створюються з кореня скриптами `sync-app.js` та `sync-web.js`. У git їх немає.
- `main.js` — оболонка Electron (CSP, дозволи, захист шляхів). `android/` — проєкт Capacitor. `android-bridge.js` — збереження експорту на Android.
- `firebase-sdk.js` збирається з `sdk/entry.js` (`npm run build:sdk`). `firestore.rules` — правила бази.
- `tests/check.js` перевіряє склад і налаштування, `tests/logic.js` — логіку застосунку (jsdom), `tests/cloud.js` — роботу з хмарою.

### Команди (Windows PowerShell, папка проєкту)
    npm install            # один раз, встановлює залежності
    npm start              # відкрити вікно застосунку (Electron)
    npm test               # синхронізація app/ і www/ та всі перевірки
    npm run sync:all       # лише скопіювати корінь в app/ і www/
    npm run dist           # зібрати інсталятор exe в dist/
    npm run cap            # синхронізувати www/ у проєкт Android
    npm run open           # відкрити проєкт в Android Studio
    npm run clean          # видалити все, що перезбирається (npm run clean -- --dry: лише показати)

### Випуск версії
    npm run release -- patch      # або minor, major, чи точна версія: npm run release -- 2.6.0
Перед запуском `git status` має бути чистим. Скрипт піднімає версію в `package.json`, `package-lock.json`, `android/app/build.gradle` (versionName і versionCode) та в кеші `sw.js`, робить коміт `Release vX.Y.Z`, ставить тег і пушить. Тег запускає `.github/workflows/release.yml`: тести, потім збірка `Song-Editor-X-setup.exe`, `Song-Editor-X-portable.exe` і `Song-Editor-X.apk`, потім публікація в Releases. Якщо тест або збірка впали, реліз не публікується. Кнопка «Run workflow» лише збирає файли в Artifacts.

Якщо реліз не з'явився: Actions, останній запуск, червоний крок. Повторити: «Re-run jobs». Помилковий тег видаляється так: `git tag -d v2.5.0; git push origin :refs/tags/v2.5.0`.

### Підпис Android
Реліз підписується вашим ключем із секретів репозиторію (Settings, Secrets and variables, Actions): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Без секретів workflow не публікує реліз. Файл `release.jks` зберігайте поза репозиторієм і в кількох місцях: якщо загубите, не зможете оновлювати застосунок. Тестові збірки без тега підписуються debug-ключем із репозиторію і не публікуються. Файл ключа в base64: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("release.jks"))`.

Вхід в APK іде через системне вікно вибору акаунта. Google приймає лише ключ, чий SHA-1 додано у Firebase (Project settings, Song Editor Android): це релізний ключ. Debug-ключ не додавайте, він лежить у репозиторії. Після зміни відбитків завантажте новий `android/app/google-services.json`.

### Windows
Вхід в exe відкривається у звичайному браузері. Для цього потрібен OAuth client типу **Desktop app** (Google Cloud → APIs & Services → Credentials, проєкт `song-editor-d40e8`). Завантажений JSON покладіть у корінь проєкту як `google-desktop.json` (у git він не потрапляє), а його вміст — у секрет репозиторію `GOOGLE_DESKTOP_JSON`.

Застосунок без підпису коду. Під час першого запуску інсталятора SmartScreen покаже «Windows захистила ваш комп'ютер»: «Докладніше», «Все одно виконати». Встановлена версія сама оновлюється з GitHub Releases, portable — ні.

### Firebase (хмара та обмін піснями)
- Правила: `firestore.rules`, публікуються в консолі Firebase (Firestore Database, Rules) або `firebase deploy --only firestore:rules`.
- Строк життя надісланих пісень (`shares`): 30 днів, поле `expireAt`. Політика TTL у Firestore вимагає платного тарифу Blaze, тому її не використано: прострочені пісні видаляє сам застосунок (`cloud.js`: отримувач під час відкриття вхідних, відправник під час входу). Нічого вмикати в консолі не треба.
- Версію SDK змінюйте так: `npm install`, `npm run build:sdk`, `npm run sync:all`.

### Правила розробки
- Новий веб-файл додайте у списки `sync-app.js`, `sync-web.js` та `sw.js`; `npm test` нагадає, якщо забути.
- Inline-скриптів і `onclick="..."` в `index.html` бути не повинно: CSP їх заблокує.
- Оновлюйте залежності по одній і після кожної запускайте `npm test`.

### Публікація PWA (GitHub Pages)
- Деплой іде з `.github/workflows/pages.yml`: на кожен пуш у `main` спочатку `npm test`, і лише якщо все зелене, публікуються веб-файли (`scripts/build-pages.js`, список береться з `sw.js`). Тести, `android/`, `scripts/` і `firestore.rules` на сайт не потрапляють.
- Увімкнути один раз: GitHub → репозиторій → Settings → Pages → Build and deployment → Source: **GitHub Actions**.
- `tests/cloud.js` перевіряє `cloud.js` з фейковим Firebase (синхронізація, видалення, обмін, строк за серверним часом). Правила Firestore ці тести не перевіряють.
- `npm run release` сам запускає `npm test` і працює лише з гілки `main`.
