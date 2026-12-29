# ArewaVault — Python Cloud Deployment Guide / Jagorar Sanya Aiki a Cloud

Deploy directly on **Hugging Face Spaces (Docker)**, **Render**, or **Koyeb**.

## Quick Steps (English)
1. Push these files to a private GitHub repository or create a Docker Space.
2. Add environment variables in your host's **Secrets** panel:
   - `APP_ADMIN_PASSWORD` (your private login password — never committed in code)
   - `STORAGE_ENCRYPTION_KEY` (strong random passphrase for Fernet AES encryption)
   - `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (optional defaults)
3. Mount a persistent volume at `/app/storage` so `./storage/vault.db` survives restarts.
4. Build and run with the included `Dockerfile` (installs Playwright Chromium automatically).

## Matakai cikin Sauƙi (Hausa)
1. Dora waɗannan fayiloli a GitHub ko Docker Space na sirri.
2. Sanya kalmar sirri a sashin **Secrets** na uwar garke (`APP_ADMIN_PASSWORD` da `STORAGE_ENCRYPTION_KEY`).
3. Haɗa ma'ajin bayanai mai dawwama a `/app/storage` don kada bayanai su ɓace.
4. Gudu da `Dockerfile` — zai girka Playwright Chromium da kansa.

## Verification Safety Note
`browser_runner.py` uses standard Playwright automation with respectful delays and **pauses for manual human verification** whenever a CAPTCHA or security check appears. It intentionally does not include CAPTCHA-bypass or anti-detection evasion code.
