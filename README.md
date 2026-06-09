# ⚡ SpeedTrack — GPS Speed & Location Tracker

A professional, aviation-HUD–styled GPS speedometer PWA. Runs in any modern browser, installs as a home-screen app, and can be packaged into an Android APK with Capacitor.

---

## ✨ Features

| Feature | Details |
|---|---|
| Real-time speedometer | SVG arc gauge, km/h ↔ mph toggle |
| Live coordinates | Latitude, longitude, altitude, accuracy |
| Compass | Animated needle with cardinal labels |
| Interactive map | Leaflet + OpenStreetMap, live position marker, trip path |
| Trip statistics | Distance, avg speed, max speed, duration |
| Trip history | Saved locally, delete individual trips |
| Export | CSV and JSON download |
| Dark / Light mode | Auto-detects system preference, manually toggleable |
| PWA | Installable, offline-capable via Service Worker |
| Responsive | Mobile-first, works on any screen size |

---

## 📁 Project Structure

```
gps-tracker/
├── index.html          # App shell & markup
├── style.css           # All styles (CSS custom properties for theming)
├── script.js           # Core app logic (ES6 classes, no framework)
├── manifest.json       # PWA manifest
├── service-worker.js   # Offline caching (Cache First + Network First)
├── generate-icons.js   # Node script to generate PWA icons
├── icons/              # PWA icons (create with generate-icons.js)
│   ├── icon-72.png
│   ├── icon-96.png
│   ├── icon-128.png
│   ├── icon-144.png
│   ├── icon-152.png
│   ├── icon-192.png
│   ├── icon-384.png
│   └── icon-512.png
└── README.md
```

---

## 🚀 Quick Start in VS Code

### 1. Open the project

```bash
# Clone or copy the folder, then:
cd gps-tracker
code .
```

### 2. Generate icons (one-time)

```bash
npm init -y
npm install canvas
node generate-icons.js
```

> **Alternative:** Skip the script and place your own PNGs in `./icons/` named `icon-{size}.png`.

### 3. Serve locally

GPS requires **HTTPS or localhost**. Use any of these:

```bash
# Option A — VS Code Live Server extension (recommended)
# Right-click index.html → "Open with Live Server"

# Option B — Node http-server
npx http-server . -p 8080 --cors

# Option C — Python
python3 -m http.server 8080
```

Open `http://localhost:8080` in Chrome or Edge. Accept the location permission prompt.

### 4. Test on a real Android device (for accurate GPS)

```bash
# Forward localhost to your phone via USB (Android)
adb reverse tcp:8080 tcp:8080
# Then open http://localhost:8080 in Chrome on the device
```

---

## 📱 Convert to Android APK — Capacitor

Capacitor wraps the web app in a native Android WebView.

### Prerequisites

- Node.js 18+
- Android Studio (with SDK 33+ and a configured emulator or USB device)
- Java 17+

### Steps

```bash
# 1. Initialise a Node project if you haven't already
npm init -y

# 2. Install Capacitor
npm install @capacitor/core @capacitor/cli @capacitor/android

# 3. Initialise Capacitor (answer the prompts)
npx cap init SpeedTrack com.yourname.speedtrack --web-dir .

# 4. Add the Android platform
npx cap add android

# 5. Sync web files into the native project
npx cap sync android

# 6. Open in Android Studio
npx cap open android
```

Inside Android Studio:
- Select **Build → Build Bundle(s) / APK(s) → Build APK(s)**
- The APK appears in `android/app/build/outputs/apk/debug/`

### Capacitor Plugins (recommended for a production app)

```bash
# Native geolocation (more reliable than browser API on Android)
npm install @capacitor/geolocation
npx cap sync android

# Keep screen awake during tracking
npm install @capacitor-community/keep-awake
npx cap sync android
```

Update `script.js` to use `@capacitor/geolocation` when running natively:

```js
import { Geolocation } from '@capacitor/geolocation';

// Replace navigator.geolocation.watchPosition with:
const watchId = await Geolocation.watchPosition(
  { enableHighAccuracy: true },
  (position, err) => { /* handle */ }
);
```

### Required Android permissions

Add to `android/app/src/main/AndroidManifest.xml` (Capacitor usually adds these automatically):

```xml
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
```

---

## 🔄 Alternative: TWA (Trusted Web Activity) via Bubblewrap

If you have a public HTTPS URL, you can create a Play Store–ready APK without Android Studio:

```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest https://your-domain.com/manifest.json
bubblewrap build
```

---

## 🌐 Deploy to HTTPS (required for GPS on phones)

| Platform | Command |
|---|---|
| **Netlify** | `netlify deploy --dir . --prod` |
| **Vercel** | `vercel --prod` |
| **GitHub Pages** | Push to `gh-pages` branch |
| **Firebase Hosting** | `firebase deploy` |

---

## 🏗️ Architecture Notes

### JavaScript (script.js)

The app is split into four classes with clear responsibilities:

| Class | Responsibility |
|---|---|
| `GPSTracker` | State machine (idle/tracking/paused), geolocation watch, trip maths |
| `UIController` | All DOM reads/writes; never touches GPS logic |
| `MapController` | Leaflet map, marker, polyline; lazy-initialised |
| `HistoryStore` | localStorage persistence (load / save / add / remove / clear) |
| `App` | Wires the above together, binds all events |

### Service Worker caching

| Resource | Strategy |
|---|---|
| App shell (HTML/CSS/JS) | Cache First → network update |
| Leaflet CDN assets | Cache First |
| Map tiles (OSM) | Network First → tile cache fallback |
| Everything else | Network First |

### Speed calculation

- Primary source: `GeolocationCoordinates.speed` (m/s → km/h)
- Distance: Haversine formula between consecutive waypoints
- Average speed: mean of all speed samples during the trip
- Jitter filter: distance increments < 1 m are ignored

---

## 🔧 Customisation

| What | Where |
|---|---|
| Max speedometer scale | `MAX_SPEED_KMH` in `script.js` |
| Accent colour | `--accent` in `:root` in `style.css` |
| Map tile provider | `L.tileLayer(url)` in `MapController.init()` |
| Cache version (bust on deploy) | `CACHE_VERSION` in `service-worker.js` |
| GPS update interval / battery use | `maximumAge` option in `_startWatch()` |

---

## 🐛 Troubleshooting

**GPS permission denied**
- On Android Chrome: Settings → Site settings → Location → Allow
- Service Workers only work on `localhost` or HTTPS

**Speed always shows 0**
- The browser GPS API returns `null` for speed when stationary or on some desktop browsers
- Test on a real moving device for accurate readings

**Map tiles not loading offline**
- Tiles are cached on first visit — browse your area while online first
- The tile cache is separate from the app shell cache

**APK crashes on launch**
- Check `android/app/src/main/res/xml/network_security_config.xml` allows cleartext for localhost during dev
- Run `adb logcat` to see native errors

---

## 📄 Licence

MIT — free to use, modify, and distribute.
