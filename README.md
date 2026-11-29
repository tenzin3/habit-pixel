# Dotday – Habit Tracker

**Try it:** https://tenzin3.github.io/habit-pixel/

A free, offline, private habit tracker. Every check-in fills a dot, so you can see your consistency at a glance. No account, no ads, no tracking, and your data stays on your phone.

<p align="center">
  <img src="docs/screenshots/home.png" width="250" alt="Habits with pixel grids">
  <img src="docs/screenshots/library.png" width="250" alt="Quick habits library">
  <img src="docs/screenshots/detail.png" width="250" alt="Habit stats and yearly grid">
</p>
<p align="center">
  <img src="docs/screenshots/analytics.png" width="250" alt="Analytics">
  <img src="docs/screenshots/journal.png" width="250" alt="Journal with notes and moods">
  <img src="docs/screenshots/dark.png" width="250" alt="Dark theme">
</p>

## Features

- 110 ready-made habits, plus custom ones
- Build good habits or quit/limit bad ones
- Daily, weekly or monthly goals
- Streaks, analytics, notes and mood journal
- Drag to reorder, categories, search
- Light/dark theme, works offline
- Export/import backup

## Website

Dotday runs right in your browser at **[tenzin3.github.io/habit-pixel](https://tenzin3.github.io/habit-pixel/)**. There's nothing to sign up for. It works on phones, tablets and computers, and keeps working offline once it's loaded. Your habits are saved in your browser on that device, so use **Settings → Export** to back them up or move them to another device.

## Install

- **Android:** [download the APK](https://github.com/tenzin3/habit-pixel/releases/latest/download/dotday.apk), or open the website in Chrome → **⋮** → **Add to Home screen**
- **iPhone / iPad:** open the website in Safari → **Share** → **Add to Home Screen**

The Android APK is made with [PWABuilder](https://www.pwabuilder.com), a free tool from Microsoft that turns a website into an installable app. It packages this site as an Android app (a Trusted Web Activity), so the APK always shows the latest version of the website and doesn't need reinstalling when the app updates.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## License

MIT
