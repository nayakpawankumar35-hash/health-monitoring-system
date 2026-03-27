# Elder Health Monitoring System Frontend

Files
1. `index.html` for the main auth and dashboard UI
2. `style.css` for the page styling
3. `app.js` for login, protected fetch calls, alerts, and history rendering
4. `assets/` for optional images and icons

How to run
1. Start the backend with `npm start`
2. Open `http://localhost:5000` or `http://127.0.0.1:5000`
3. Do not open `index.html` directly with `file://`

Role behavior
1. CareManager can add health data
2. Parent can view health data and use the Emergency Button
3. Child has read-only access to health data and alerts
