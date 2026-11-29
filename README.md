# Dotday – Habit Tracker

A free, offline, private habit tracker for your phone. Every time you do a habit, a dot in its grid gets colored in, so you can see your consistency at a glance.

- **100% free.** No paid services, no accounts, no ads, no tracking.
- **Works offline.** Installs to your Android home screen like a normal app.
- **Private.** All data stays on your phone (browser storage). Export a backup any time.

## Features

- **Quick habits library**: 110 ready-made habits in categories (Fitness, Health, Nutrition, Mind, Productivity, Self-care, Social, Finance), with search and multi-select
- **Positive and negative habits**: build good habits, or quit and limit bad ones (e.g. *Stop smoking ≤0/day*, *Limit coffee ≤2 cups/day*)
- Pixel grid for every habit, with weekday and month labels (34 weeks on the card, a full year in the habit view)
- Daily, weekly or monthly goals with a target count and unit (e.g. *8 glasses a day*, *3 times a week*)
- One-tap check-in with **Undo**
- **Date strip** and calendar button to log past days
- Tap any dot to add a **note** and your **mood**; long-press a card for options
- Tabs: **Habits**, **Journal** (all notes and moods), **Analytics** (streaks, success rates, 14-day chart, mood), **Settings**
- Category filter chips, search and sort (my order, A → Z, by streak)
- **Drag to reorder**: tap ⇅ → *Reorder habits*, then drag the ≡ handles
- Reorder, archive and restore, delete
- Light, dark or system theme; week starts Monday or Sunday
- Export / import backup (JSON file)

## Run it on your computer

It's plain HTML, CSS and JavaScript, with no build step and nothing to install.

```bash
cd ~/Desktop/habit-pixel
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser.

## Put it on your Android phone (free, using GitHub Pages)

1. Push this project to GitHub (see below).
2. On GitHub, open the repo → **Settings** → **Pages**.
3. Under **Build and deployment**, set **Source: Deploy from a branch**, **Branch: `main`**, folder **`/ (root)`**, then **Save**.
4. After about a minute, your app is live at
   **https://tenzin3.github.io/habit-pixel/**
5. On your phone, open that link in **Chrome** → tap **⋮** → **Add to Home screen** (or **Install app**).

It now has its own icon, opens full screen, and works without internet.

### Automatic APK builds (GitHub Actions)

The workflow in `.github/workflows/android-apk.yml` builds a signed APK with Google's free
[Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap), the same tool PWABuilder uses, and publishes it as a
GitHub Release. The latest APK is always at:

**https://github.com/tenzin3/habit-pixel/releases/latest/download/dotday.apk**

It runs when you change `manifest.webmanifest`, `icons/` or `twa/twa-manifest.json`, or when you press **Run workflow**
on the **Actions** tab. Day-to-day changes to the app don't need a new APK, because the installed app loads the live site.

**One-time setup** (uses the files from your PWABuilder download, so new builds install as updates):

1. Open `signing-key-info.txt` from the PWABuilder zip.
2. In `twa/twa-manifest.json`, set `"packageId"` to the **Package ID** you used on PWABuilder.
3. On GitHub, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `KEYSTORE_BASE64`: run `base64 -i signing.keystore | pbcopy` on your Mac, then paste
   - `KEYSTORE_PASSWORD`: the *key store password*
   - `KEY_PASSWORD`: the *key password*
   - `KEY_ALIAS`: the *key alias*

Never commit `signing.keystore` or your passwords to the repo.

### Want a real `.apk` file by hand? (optional, also free)

1. Go to https://www.pwabuilder.com
2. Paste your app link (`https://tenzin3.github.io/habit-pixel/`) and click **Start**.
3. Choose **Android** → **Generate** and download the package.
4. Copy the `.apk` to your phone and open it (allow "Install unknown apps" for your file manager when asked).

## Push to GitHub

```bash
cd ~/Desktop/habit-pixel
git push -u origin main
```

## Your data

Everything is saved in your browser's storage on that device only. Clearing Chrome's site data or uninstalling deletes it, so use **⚙️ Settings → Export** now and then and keep the file somewhere safe (e.g. Google Drive). Use **Import** to restore it on any device.

## Updating the app

After changing any file, bump the `CACHE` name in `sw.js` (e.g. `dotday-v2`) so installed copies pick up the new version, then push.

## Project files

| File | What it does |
|---|---|
| `index.html` | Page layout |
| `styles.css` | Look and feel, light and dark themes |
| `app.js` | All app logic: habits, check-ins, streaks, storage |
| `library.js` | The ready-made habits in the Quick habits picker |
| `twa/twa-manifest.json` | Android app settings for the APK build |
| `.github/workflows/android-apk.yml` | Builds the APK on GitHub |
| `sw.js` | Service worker, for offline use |
| `manifest.webmanifest` | Lets Android install it as an app |
| `icons/` | App icons |

## License

MIT, free to use, change and share.
