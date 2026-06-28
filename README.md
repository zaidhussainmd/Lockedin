# Locked In — Personal Progress Tracking PWA

**Locked In** is a high-intensity, offline-first Progressive Web App (PWA) designed to act as a personal commitment device. Instead of soft wellness reminders, it uses stark streaks, a rolling grace-day system, and scheduled lock-in windows with countdowns and pace projections to keep you accountable.

---

## ⚡ Key Features

1. **Custom Categories**
   - Create, edit, delete, and reorder categories.
   - Assign colors from our design palette.
   - Configure custom default daily minute targets.

2. **Daily Log & Checklist**
   - Log actual minutes spent and mark tasks completed.
   - Dual-Framed Progress Display:
     - **Simple Mode**: Displays completion percentage (e.g. `80% Complete`).
     - **Loss Mode**: Warns you of streak break conditions (e.g. `20% Left before streak breaks`).
   - Track daily intents ("what matters most") and end-of-day reflections.

3. **Streaks & Rolling Grace Days**
   - Track current and longest streaks.
   - **Grace Day System**: Exactly **one grace day** is allowed in any rolling 7-day window. Missing a second day in the same window resets the streak immediately.

4. **Lock-In Periods**
   - Commit to focus periods with fixed dates (e.g. "Finals Prep" or "Summer Sprint").
   - Set custom minimum category requirements for the duration.
   - Active countdown timer in real-time.
   - Separate lock-in streak tracker and **Pace Projection** status (notifying you if you are "On Track" or "Falling Behind").
   - **Post-Lock-In Retrospective**: Permanently saves summaries containing strongest/weakest categories, total hits, grace days used, and max streak.

5. **Analytics & Heatmap**
   - GitHub-style contribution calendar displaying the last 6 months of logging (with grace days shown as amber dots).
   - Weekly & Monthly category breakdown charts (using Recharts).
   - Stats dashboard comparing this week's logged minutes vs. last week (up/down delta indicators).

6. **Offline Capability & Security**
   - Works 100% offline via browser IndexedDB and a service worker.
   - No login, no servers, zero backend trackers.
   - Full JSON Export and Import capabilities in settings for manual backups.

---

## 🎨 Design System

Locked In uses a flat, sharp, high-contrast dark palette to inspire focus:
- **Background**: `#0A0B0D` (Deep Void)
- **Surface**: `#15171B` (Dark Coal)
- **Border**: `#24262B` (Iron Grey)
- **Accent/Primary**: `#FF5A1F` (Molten Orange)
- **Success**: `#3DDC84` (Neon Emerald)
- **Danger**: `#FF3B30` (Vibrant Coral)
- **Grace**: `#F2A93B` (Amber)

Typography includes **Space Grotesk** for display numbers, **Inter** for body text, and **JetBrains Mono** for dates, times, and statistics.

---

## 🛠️ Local Development Setup

To run Locked In locally:

### 1. Prerequisites
Ensure you have [Node.js](https://nodejs.org/) installed (v16.0.0 or higher is recommended).

### 2. Install Dependencies
Navigate to the root directory and run:
```bash
npm install
```

### 3. Start Development Server
```bash
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 4. Running Tests
To run the streak calculation unit tests:
```bash
npx ts-node src/utils/test-streak.ts
```

---

## 📦 Production Build & Deployment

To bundle the application for production:

```bash
npm run build
```
This generates optimized static files in the `dist/` directory.

### Hosting Recommendations (Free & Fast)

1. **Vercel**
   - Install Vercel CLI: `npm i -g vercel`
   - Run `vercel` in the root folder.
   - Select default settings.

2. **Netlify**
   - Drag-and-drop the generated `dist/` folder into the Netlify Web interface.
   - Or configure continuous deployment from GitHub pointing build command to `npm run build` and directory to `dist`.

3. **GitHub Pages**
   - Configure a GitHub action to deploy on push, or use the `gh-pages` npm package to deploy the `dist/` bundle directly.

---

## 💡 Quick Start: Demo Mode
To see the app in full action immediately:
1. Go to the **Settings** tab.
2. Scroll to the **Data Backup** panel on the bottom-right.
3. Click **Seed Demo Data**.
4. The database will populate with **180 days of realistic history, two lock-in periods, and comparative data**. You will be redirected immediately to the **Analytics** screen.
