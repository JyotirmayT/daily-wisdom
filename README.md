# Daily Wisdom

**Daily Wisdom** is a calm, minimal iOS app that delivers 5 verified, non-repeating quotes every day—paired with plain-language meaning, 3 practical daily actions, mood-matched photography, a 3D glassmorphism flip card, 8:00 AM local reminders, and 9:16 (`1080×1920`) PNG sharing.

---

## Two Ways to Run the Backend

| Feature | **Option A: \$0 Free Mode (No Credit Card)** | **Option B: Firebase Cloud Functions** |
|---|---|---|
| Daily Scheduler (`00:05 Asia/Kolkata`) | GitHub Actions (`cron: '35 18 * * *'`) | Cloud Scheduler (`5 0 * * *`) |
| Quote Research | Gemini 2.5 Flash Free Tier | Gemini 2.5 Flash + Search Grounding |
| Source Verification | Free Wikiquote + Wikipedia APIs | Grounded Search + HTTP Reachability |
| Backgrounds | Free Unsplash API (with attribution) | Imagen 4 + Cloud Storage (Unsplash fallback) |
| Feed Hosting | GitHub Pages (`/docs/daily/today.json`) | `getDailyQuotes` HTTPS Cloud Function |
| Billing Card Required? | **No (\$0)** | Yes (Firebase Blaze plan) |

---

## Option A: \$0 Free Setup (Recommended, No Credit Card)

### 1. Get Your 2 Free API Keys (No Card Needed)
- **Gemini API Key (Free Tier)**: Create a free API key in [Google AI Studio](https://aistudio.google.com/) (do not attach billing).
- **Unsplash Access Key (Free Tier)**: Create a free app at [Unsplash Developers](https://unsplash.com/developers) and copy the **Access Key**.

### 2. Push to GitHub & Enable Daily Automation
1. Create a **public** GitHub repository (public repos get unlimited free GitHub Actions minutes and free GitHub Pages) and push `daily-wisdom/` to `main`.
2. In your GitHub repo, go to **Settings → Secrets and variables → Actions** and add two repository secrets:
   - `GEMINI_API_KEY`
   - `UNSPLASH_ACCESS_KEY`
3. Enable **GitHub Pages**: go to **Settings → Pages** → **Deploy from a branch** → select branch `main` and folder `/docs` → **Save**.
4. Generate your first 5 quotes immediately: go to the **Actions** tab → **Daily Wisdom Free Quote Generator** → **Run workflow**.  
   *(After this, it runs automatically every night at `00:05 Asia/Kolkata` and publishes `docs/daily/today.json`.)*

### 3. Point the App to Your Free Feed
Create `app/.env` with your GitHub Pages URL:
```env
EXPO_PUBLIC_API_BASE_URL=https://<your-github-username>.github.io/<your-repo-name>
```

### 4. Run on Your iPhone for \$0 (Without Keeping Your PC On)
1. Install dependencies and sign into your free Expo account:
   ```bash
   cd app
   npm install
   npx expo login
   ```
   *(Sign into the **same free Expo account** in Expo Go on your iPhone.)*
2. **To preview live from your PC:**
   ```bash
   npx expo start --tunnel
   ```
3. **To open anytime from Expo Go without your PC running (\$0, no Apple Developer account):**
   ```bash
   npx eas-cli login
   npx eas-cli update --branch preview --message "Daily Wisdom"
   ```
   Open **Expo Go** on your iPhone → go to your project → it loads directly from Expo's cloud without your computer!

---

## Option B: Firebase Cloud Functions Setup (Optional)

If you prefer Firebase Cloud Functions + Imagen AI backgrounds:
1. Switch your Firebase project to the **Blaze** plan and enable Firestore & Cloud Storage.
2. Set secrets in Google Cloud Secret Manager:
   ```bash
   firebase login
   firebase use <your-firebase-project-id>
   firebase functions:secrets:set GEMINI_API_KEY
   firebase functions:secrets:set UNSPLASH_ACCESS_KEY
   firebase functions:secrets:set MANUAL_TRIGGER_SECRET
   firebase deploy --only firestore,storage,functions
   ```
3. Trigger `generateTodayNow` manually:
   ```bash
   curl -X POST "https://asia-south1-<your-project-id>.cloudfunctions.net/generateTodayNow?force=true" \
     -H "Authorization: Bearer <YOUR_MANUAL_TRIGGER_SECRET>"
   ```
4. Set `app/.env` to `EXPO_PUBLIC_API_BASE_URL=https://asia-south1-<your-project-id>.cloudfunctions.net`.

---

## Checks & Unit Tests

```bash
# App TypeScript check
cd app
npm run typecheck

# Backend build & unit tests (deduplication, verification, Wikiquote, image retention)
cd ../functions
npm run build
npm test
```

---

## Standalone Home-Screen App (Apple Developer Account Required)

`app/eas.json` and `app/app.json` are preconfigured for **EAS Build** (`com.dailywisdom.app`):
```bash
cd app
npx eas-cli build --platform ios --profile preview
```
*(Apple requires an Apple Developer membership for standalone iOS installs and App Store / TestFlight distribution.)*
