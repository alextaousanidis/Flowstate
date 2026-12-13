# FlowState OS — Tablet & Mobile Productivity Suite (with Google Calendar Read & Write)

A cross-device productivity workspace built for tablets (with pressure-sensitive S-Pen canvas) and mobile phones, featuring real-time cloud synchronization, Galaxy Watch 7 biometric adaptation, and bidirectional Google Calendar sync.

## Quick Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Connect Firebase & Google Calendar API:**
   - Go to [Firebase Console](https://console.firebase.google.com/) and create a project.
   - Enable **Authentication** (**Google** & **Anonymous** providers) and **Firestore Database**.
   - Open [Google Cloud Console](https://console.cloud.google.com/) for the same project:
     - Go to **APIs & Services -> Library**, search for **Google Calendar API**, and click **Enable**.
     - Go to **APIs & Services -> OAuth consent screen -> Test users** and add your Google email address.
   - Paste your Firebase Web App config keys into `src/firebaseConfig.js`.

3. **Run & Install on Tablet & Phone:**
   ```bash
   npm run dev
   ```
   - Deploy to Vercel or Netlify for HTTPS hosting.
   - Open the URL on your **tablet** and **phone**, tap **Add to Home Screen / Install App**, and click **Connect GCal** in the top bar.
