'use strict';

const express = require('express');
const multer  = require('multer');
const { parse } = require('csv-parse/sync');
const router  = express.Router();
const geo     = require('../lib/geodesy');

// multer: store CSV in memory (no disk writes needed)
const upload  = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// ─── helpers ──────────────────────────────────────────────────────────────────

function getEll(body) {
  const { ellipsoid = 'wgs84', a, invf } = body;
  return geo.resolveEllipsoid(ellipsoid, parseFloat(a), parseFloat(invf));
}

function ok(res, data)  { res.json({ ok: true,  data }); }
function err(res, msg, code = 400) { res.status(code).json({ ok: false, error: msg }); }

// ─── GET /api/ellipsoids ──────────────────────────────────────────────────────
router.get('/ellipsoids', (_req, res) => {
  const list = Object.entries(geo.ELLIPSOIDS).map(([code, e]) => {
    const f  = 1 / e.invf;
    const b  = e.a * (1 - f);
    const e2 = 2 * f - f * f;
    return { code, name: e.name, a: e.a, b: +b.toFixed(4), invf: e.invf, e2: +e2.toFixed(12) };
  });
  ok(res, list);
});

// ═══════════════════════════════════════════════════════════════════
// MODULE 1  — POST /api/cart2geo   (single)
// ═══════════════════════════════════════════════════════════════════
router.post('/cart2geo', (req, res) => {
  try {
    const ell = getEll(req.body);
    const { X, Y, Z } = req.body;
    if ([X, Y, Z].some(v => v === undefined || v === '')) return err(res, 'X, Y and Z are required.');
    const geoRes = geo.cartesianToGeodetic(+X, +Y, +Z, ell);
    const qc     = geo.qualityCheck(+X, +Y, +Z, geoRes, ell);
    ok(res, { ...geoRes, ...qc });
  } catch (e) { err(res, e.message); }
});

// MODULE 1  — POST /api/cart2geo/batch   (CSV upload or JSON array)
router.post('/cart2geo/batch', upload.single('file'), (req, res) => {
  try {
    const ell = getEll(req.body);
    let rows;

    if (req.file) {
      // CSV upload
      rows = parse(req.file.buffer.toString(), {
        columns: true, skip_empty_lines: true, trim: true,
      });
    } else if (req.body.points) {
      rows = JSON.parse(req.body.points);
    } else {
      return err(res, 'Provide a CSV file or a JSON "points" array.');
    }

    const results = rows.map((row, i) => {
      try {
        const name   = row.name || row.Name || `PT-${String(i + 1).padStart(3, '0')}`;
        const X = parseFloat(row.X || row.x);
        const Y = parseFloat(row.Y || row.y);
        const Z = parseFloat(row.Z || row.z) || 0;
        if ([X, Y, Z].some(isNaN)) return { name, error: 'Invalid XYZ values' };
        const geoRes = geo.cartesianToGeodetic(X, Y, Z, ell);
        const qc     = geo.qualityCheck(X, Y, Z, geoRes, ell);
        return { name, input: { X, Y, Z }, ...geoRes, ...qc };
      } catch (e) {
        return { name: `row-${i}`, error: e.message };
      }
    });

    ok(res, results);
  } catch (e) { err(res, e.message); }
});

// ═══════════════════════════════════════════════════════════════════
// MODULE 2  — POST /api/geo2cart   (single)
// ═══════════════════════════════════════════════════════════════════
router.post('/geo2cart', (req, res) => {
  try {
    const ell = getEll(req.body);
    let { lat, lon, h = 0 } = req.body;

    // Accept DMS if lat/lon not supplied directly
    if (lat === undefined && req.body.latD !== undefined) {
      lat = geo.dmsToDecimal(req.body.latD, req.body.latM, req.body.latS, req.body.latDir || 'N');
      lon = geo.dmsToDecimal(req.body.lonD, req.body.lonM, req.body.lonS, req.body.lonDir || 'E');
    }

    lat = +lat; lon = +lon; h = +h || 0;
    if (isNaN(lat) || isNaN(lon)) return err(res, 'Latitude and longitude are required.');
    if (lat < -90 || lat > 90)   return err(res, 'Latitude must be between -90° and 90°.');

    const cartRes = geo.geodeticToCartesian(lat, lon, h, ell);
    ok(res, { lat, lon, h, ...cartRes });
  } catch (e) { err(res, e.message); }
});

// MODULE 2  — POST /api/geo2cart/batch
router.post('/geo2cart/batch', upload.single('file'), (req, res) => {
  try {
    const ell = getEll(req.body);
    let rows;
    if (req.file) {
      rows = parse(req.file.buffer.toString(), {
        columns: true, skip_empty_lines: true, trim: true,
      });
    } else if (req.body.points) {
      rows = JSON.parse(req.body.points);
    } else {
      return err(res, 'Provide a CSV file or "points" JSON array.');
    }

    const results = rows.map((row, i) => {
      try {
        const name = row.name || row.Name || `PT-${String(i + 1).padStart(3, '0')}`;
        let lat, lon, h = parseFloat(row.h || row.H || row.height) || 0;

        // DMS if latD column present
        if (row.latD !== undefined) {
          lat = geo.dmsToDecimal(row.latD, row.latM, row.latS, row.latDir || 'N');
          lon = geo.dmsToDecimal(row.lonD, row.lonM, row.lonS, row.lonDir || 'E');
        } else {
          lat = parseFloat(row.lat || row.Lat || row.latitude);
          lon = parseFloat(row.lon || row.Lon || row.longitude);
        }

        if (isNaN(lat) || isNaN(lon)) return { name, error: 'Invalid lat/lon' };
        const cartRes = geo.geodeticToCartesian(lat, lon, h, ell);
        return { name, input: { lat, lon, h }, ...cartRes };
      } catch (e) {
        return { name: `row-${i}`, error: e.message };
      }
    });

    ok(res, results);
  } catch (e) { err(res, e.message); }
});

// ═══════════════════════════════════════════════════════════════════
// MODULE 3  — POST /api/bearing   (single)
// ═══════════════════════════════════════════════════════════════════
router.post('/bearing', (req, res) => {
  try {
    const { N1, E1, N2, E2 } = req.body;
    if ([N1, E1, N2, E2].some(v => v === undefined || v === ''))
      return err(res, 'N1, E1, N2 and E2 are required.');
    const result = geo.distanceBearing(+N1, +E1, +N2, +E2);
    ok(res, result);
  } catch (e) { err(res, e.message); }
});

// MODULE 3  — POST /api/bearing/batch
router.post('/bearing/batch', upload.single('file'), (req, res) => {
  try {
    let rows;
    if (req.file) {
      rows = parse(req.file.buffer.toString(), { columns: true, skip_empty_lines: true, trim: true });
    } else if (req.body.points) {
      rows = JSON.parse(req.body.points);
    } else return err(res, 'Provide a CSV file or "points" JSON array.');

    const results = rows.map((row, i) => {
      try {
        const name = row.name || row.Name || `LINE-${String(i + 1).padStart(3, '0')}`;
        const N1 = parseFloat(row.N1), E1 = parseFloat(row.E1);
        const N2 = parseFloat(row.N2), E2 = parseFloat(row.E2);
        if ([N1, E1, N2, E2].some(isNaN)) return { name, error: 'Invalid coordinates' };
        return { name, input: { N1, E1, N2, E2 }, ...geo.distanceBearing(N1, E1, N2, E2) };
      } catch (e) { return { name: `row-${i}`, error: e.message }; }
    });

    ok(res, results);
  } catch (e) { err(res, e.message); }
});

// ═══════════════════════════════════════════════════════════════════
// MODULE 4  — POST /api/spherical   (single)
// ═══════════════════════════════════════════════════════════════════
router.post('/spherical', (req, res) => {
  try {
    let { AD, AM, AS, BD, BM, BS, CD, CM, CS, wA, wB, wC, sideA, R } = req.body;
    // Accept flat A, B, C in decimal degrees too
    let A = req.body.A !== undefined ? +req.body.A : geo.dmsToDecimal(+AD || 0, +AM || 0, +AS || 0, 'N');
    let B = req.body.B !== undefined ? +req.body.B : geo.dmsToDecimal(+BD || 0, +BM || 0, +BS || 0, 'N');
    let C = req.body.C !== undefined ? +req.body.C : geo.dmsToDecimal(+CD || 0, +CM || 0, +CS || 0, 'N');

    [wA, wB, wC, sideA, R] = [+wA, +wB, +wC, +sideA, +R];
    if ([wA, wB, wC, sideA, R].some(v => isNaN(v) || v === 0))
      return err(res, 'wA, wB, wC, sideA and R are all required.');

    const result = geo.sphericalExcessAdjust(A, B, C, wA, wB, wC, sideA, R);
    ok(res, result);
  } catch (e) { err(res, e.message); }
});

// MODULE 4  — POST /api/spherical/batch
router.post('/spherical/batch', upload.single('file'), (req, res) => {
  try {
    let rows;
    if (req.file) {
      rows = parse(req.file.buffer.toString(), { columns: true, skip_empty_lines: true, trim: true });
    } else if (req.body.points) {
      rows = JSON.parse(req.body.points);
    } else return err(res, 'Provide a CSV file or "points" JSON array.');

    const results = rows.map((row, i) => {
      try {
        const name = row.name || row.Name || `TRI-${String(i + 1).padStart(3, '0')}`;
        const A = geo.dmsToDecimal(+row.AD||0, +row.AM||0, +row.AS||0, 'N');
        const B = geo.dmsToDecimal(+row.BD||0, +row.BM||0, +row.BS||0, 'N');
        const C = geo.dmsToDecimal(+row.CD||0, +row.CM||0, +row.CS||0, 'N');
        const wA = +row.wA, wB = +row.wB, wC = +row.wC;
        const sideA = +row.sideA || +row.a;
        const R = +row.R;
        if ([wA, wB, wC, sideA, R].some(v => isNaN(v) || v === 0))
          return { name, error: 'Missing weights or parameters' };
        return { name, input: { A, B, C, wA, wB, wC, sideA, R }, ...geo.sphericalExcessAdjust(A, B, C, wA, wB, wC, sideA, R) };
      } catch (e) { return { name: `row-${i}`, error: e.message }; }
    });

    ok(res, results);
  } catch (e) { err(res, e.message); }
});

// ═══════════════════════════════════════════════════════════════════
// MODULE 5  — POST /api/utm   (single)
// ═══════════════════════════════════════════════════════════════════
router.post('/utm', (req, res) => {
  try {
    let { N1, E1, zone1, hemi1, N2, E2, zone2, hemi2 } = req.body;
    if ([N1, E1, zone1, hemi1, N2, E2, zone2, hemi2].some(v => v === undefined || v === ''))
      return err(res, 'All 8 UTM parameters are required.');
    const result = geo.utmJoint(+N1, +E1, +zone1, hemi1, +N2, +E2, +zone2, hemi2);
    ok(res, result);
  } catch (e) { err(res, e.message); }
});

// MODULE 5  — POST /api/utm/batch
router.post('/utm/batch', upload.single('file'), (req, res) => {
  try {
    let rows;
    if (req.file) {
      rows = parse(req.file.buffer.toString(), { columns: true, skip_empty_lines: true, trim: true });
    } else if (req.body.points) {
      rows = JSON.parse(req.body.points);
    } else return err(res, 'Provide a CSV file or "points" JSON array.');

    const results = rows.map((row, i) => {
      try {
        const name = row.name || row.Name || `JNT-${String(i + 1).padStart(3, '0')}`;
        const N1 = parseFloat(row.N1), E1 = parseFloat(row.E1);
        const zone1 = parseInt(row.zone1 || row.Zone1), hemi1 = (row.hemi1 || row.Hemi1 || 'N').trim();
        const N2 = parseFloat(row.N2), E2 = parseFloat(row.E2);
        const zone2 = parseInt(row.zone2 || row.Zone2), hemi2 = (row.hemi2 || row.Hemi2 || 'N').trim();
        if ([N1, E1, zone1, N2, E2, zone2].some(isNaN)) return { name, error: 'Invalid values' };
        return { name, input: { N1, E1, zone1, hemi1, N2, E2, zone2, hemi2 }, ...geo.utmJoint(N1, E1, zone1, hemi1, N2, E2, zone2, hemi2) };
      } catch (e) { return { name: `row-${i}`, error: e.message }; }
    });

    ok(res, results);
  } catch (e) { err(res, e.message); }
});

module.exports = router;
