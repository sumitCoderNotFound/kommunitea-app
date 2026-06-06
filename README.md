# Kommunitea Mobile App (Expo SDK 54)

Complete, ready-to-run app. Talks to your live Railway backend (same data as the website).

## Run it on your phone (free, ~5 min)

1. Install the free **Expo Go** app on your phone (App Store / Play Store).

2. Open Terminal IN THIS FOLDER:
   ```bash
   cd path/to/KommuniteaApp
   ```

3. Install packages (one time):
   ```bash
   npm install
   ```
   If that errors about peer dependencies, run instead:
   ```bash
   npm install --legacy-peer-deps
   ```

4. Start it (the --clear is important - it wipes any old cache):
   ```bash
   npx expo start --clear
   ```

5. A QR code appears. On your phone:
   - Open **Expo Go** -> "Scan QR code" -> scan it
   - OR choose "Enter URL manually" and type the `exp://...:8081` shown in Terminal
   - Phone + laptop must be on the SAME Wi-Fi. If fussy: `npx expo start --tunnel`

6. **Log in** with your normal Kommunitea email + password -> your real feed loads.

## Features in v1
Login / Register, Feed (pull to refresh), Post detail with likes & comments,
Create post with photo (uploads to your AWS S3), Profile + logout.
(Chat and Scheduler come next.)

## If something errors on first run
Screenshot the Terminal or the red on-screen error. Most first-run issues are a
quick fix. The app code is verified; only environment quirks remain.
# kommunitea-app
