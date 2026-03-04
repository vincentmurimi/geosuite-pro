# GeoSuite Pro — v3.0

Professional geodetic coordinate conversion suite with 5 calculation modules,
batch CSV processing, and interactive map visualization.

---

## Modules

| # | Module | Description |
|---|--------|-------------|
| 1 | **Cartesian → Geodetic** | ECEF XYZ → φ, λ, h (Bowring iterative, ≤15 iter, 1e-13 rad tolerance) |
| 2 | **Geodetic → Cartesian** | φ, λ, h → ECEF XYZ (Decimal ° or DMS input) |
| 3 | **Bearing & Distance**   | Plane coord N,E pairs → distance + DMS bearing |
| 4 | **Spherical Excess**     | Triangle angle adjustment with weighted spherical excess |
| 5 | **UTM Joints**           | Cross-zone and cross-hemisphere UTM distance & WCB bearing |

All modules support:
- **Manual** single-point entry
- **CSV batch** import (drag & drop)
- **Points list** with batch processing
- **CSV export** of all results

---

## API Endpoints

### GET /api/ellipsoids
Returns all available reference ellipsoids.

### POST /api/cart2geo
```json
{ "X": 5109427, "Y": 3878882, "Z": -130458, "ellipsoid": "wgs84" }
```
Custom ellipsoid: `{ ..., "ellipsoid": "custom", "a": 6377298, "invf": 299.1528 }`

### POST /api/cart2geo/batch
Multipart form with `file` (CSV: `name,X,Y,Z`) + ellipsoid fields.

### POST /api/geo2cart
```json
{ "lat": -1.2921, "lon": 36.8219, "h": 0, "ellipsoid": "wgs84" }
```
DMS input: `{ "latD": 1, "latM": 49, "latS": 13.053, "latDir": "S", ... }`

### POST /api/geo2cart/batch
Multipart form with `file` (CSV: `name,lat,lon,h` or DMS 10-col format).

### POST /api/bearing
```json
{ "N1": 200000, "E1": 40000, "N2": 198000, "E2": 45000 }
```

### POST /api/bearing/batch
CSV: `name,N1,E1,N2,E2`

### POST /api/spherical
```json
{ "AD": 60, "AM": 22, "AS": 30.5, "BD": 55, "BM": 40, "BS": 49.5,
  "CD": 63, "CM": 56, "CS": 42.5, "wA": 5, "wB": 3, "wC": 6,
  "sideA": 37500, "R": 6267000 }
```

### POST /api/spherical/batch
CSV: `name,AD,AM,AS,BD,BM,BS,CD,CM,CS,wA,wB,wC,sideA,R`

### POST /api/utm
```json
{ "N1": 9850000, "E1": 400000, "zone1": 36, "hemi1": "S",
  "N2": 210000,  "E2": 450000, "zone2": 37, "hemi2": "N" }
```

### POST /api/utm/batch
CSV: `name,N1,E1,Zone1,Hemi1,N2,E2,Zone2,Hemi2`

---

## Running Locally

```bash
# Install dependencies
npm install

# Start server (default port 3000)
npm start

# Development with auto-reload
npm run dev
```

Open http://localhost:3000

---

## Deploy to Vercel (free)

```bash
npm install -g vercel
vercel login
vercel --prod
```

## Deploy to Render (free tier)

1. Push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/geosuite-pro.git
   git push -u origin main
   ```

2. Go to https://render.com → New → Web Service
3. Connect your GitHub repo
4. Build command: `npm install`
5. Start command: `npm start`
6. Deploy — free URL provided automatically

## Deploy to Railway (free tier)

```bash
npm install -g @railway/cli
railway login
railway init
railway up
```

---

## Project Structure

```
geosuite/
├── server.js              # Express entry point
├── package.json
├── vercel.json            # Vercel config
├── render.yaml            # Render config
├── lib/
│   └── geodesy.js         # All geodesy math (pure JS, no deps)
├── routes/
│   └── api.js             # REST API routes (all 5 modules + batch)
└── public/
    ├── index.html         # Frontend SPA
    ├── css/
    │   └── app.css        # All styles
    └── js/
        ├── api.js         # API client (fetch wrapper)
        └── app.js         # UI logic + map
```

---

## Supported Ellipsoids

| Code | Name | a (m) | 1/f |
|------|------|-------|-----|
| wgs84 | WGS 84 | 6,378,137.000 | 298.257223563 |
| grs80 | GRS 80 | 6,378,137.000 | 298.257222101 |
| clarke1880 | Clarke 1880 | 6,378,249.145 | 293.465 |
| clarke1866 | Clarke 1866 | 6,378,206.400 | 294.978698214 |
| bessel1841 | Bessel 1841 | 6,377,397.155 | 299.1528128 |
| airy1830 | Airy 1830 | 6,377,563.396 | 299.3249646 |
| int1924 | International 1924 | 6,378,388.000 | 297.0 |
| krass1940 | Krassovsky 1940 | 6,378,245.000 | 298.3 |
| everest1830 | Everest 1830 | 6,377,276.345 | 300.8017 |
| custom | Custom | user-defined | user-defined |
