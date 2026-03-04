/**
 * GeoSuite Pro — Core Geodesy Library
 * All formulas mirror the original Python implementations exactly.
 */

'use strict';

// ─────────────────────────────────────────────
// ELLIPSOIDS
// ─────────────────────────────────────────────
const ELLIPSOIDS = {
  wgs84:       { name: 'WGS 84',              a: 6378137.000, invf: 298.257223563 },
  grs80:       { name: 'GRS 80',              a: 6378137.000, invf: 298.257222101 },
  clarke1880:  { name: 'Clarke 1880',         a: 6378249.145, invf: 293.465       },
  clarke1866:  { name: 'Clarke 1866',         a: 6378206.400, invf: 294.978698214 },
  bessel1841:  { name: 'Bessel 1841',         a: 6377397.155, invf: 299.1528128   },
  airy1830:    { name: 'Airy 1830',           a: 6377563.396, invf: 299.3249646   },
  int1924:     { name: 'International 1924',  a: 6378388.000, invf: 297.0         },
  krass1940:   { name: 'Krassovsky 1940',     a: 6378245.000, invf: 298.3         },
  everest1830: { name: 'Everest 1830',        a: 6377276.345, invf: 300.8017      },
};

/**
 * Resolve ellipsoid parameters.
 * @param {string} code  - key in ELLIPSOIDS, or 'custom'
 * @param {number} [a]   - semi-major axis (required when code === 'custom')
 * @param {number} [invf] - inverse flattening (required when code === 'custom')
 */
function resolveEllipsoid(code, a, invf) {
  if (code === 'custom') {
    if (!a || !invf) throw new Error('Custom ellipsoid requires a and invf.');
    const f  = 1 / invf;
    const b  = a * (1 - f);
    const e2 = 2 * f - f * f;
    return { name: 'Custom', a, b, f, invf, e2 };
  }
  const ell = ELLIPSOIDS[code];
  if (!ell) throw new Error(`Unknown ellipsoid: ${code}`);
  const f  = 1 / ell.invf;
  const b  = ell.a * (1 - f);
  const e2 = 2 * f - f * f;
  return { ...ell, b, f, e2 };
}

// ─────────────────────────────────────────────
// ANGLE UTILITIES
// ─────────────────────────────────────────────

/** Decimal degrees → { D, M, S } */
function decimalToDMS(decimal) {
  const abs  = Math.abs(decimal);
  const D    = Math.floor(abs);
  const mFull = (abs - D) * 60;
  const M    = Math.floor(mFull);
  const S    = (mFull - M) * 60;
  return { D, M, S };
}

/** DMS + direction → signed decimal degrees */
function dmsToDecimal(d, m, s, dir = 'N') {
  let v = Math.abs(+d) + (+m) / 60 + (+s) / 3600;
  if (dir === 'S' || dir === 'W') v = -v;
  return v;
}

/** Format decimal degrees as DMS string with cardinal direction */
function formatDMS(decimal, directions = ['N', 'S']) {
  const { D, M, S } = decimalToDMS(decimal);
  const dir = decimal >= 0 ? directions[0] : directions[1];
  return `${D}° ${M}' ${S.toFixed(4)}" ${dir}`;
}

// ─────────────────────────────────────────────
// MODULE 1 — CARTESIAN → GEODETIC
// Bowring's iterative method (mirrors Python exactly)
// ─────────────────────────────────────────────

/**
 * Convert ECEF Cartesian (X, Y, Z) to Geodetic (lat, lon, h).
 * Uses Bowring's iterative method with 15 iterations and 1e-13 rad tolerance.
 */
function cartesianToGeodetic(X, Y, Z, ellipsoid) {
  const { a, e2 } = ellipsoid;
  const p   = Math.sqrt(X * X + Y * Y);
  const lon = Math.atan2(Y, X);

  // Initial latitude estimate
  let lat = Math.atan2(Z, p * (1 - e2));

  for (let i = 0; i < 15; i++) {
    const N   = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
    const lat2 = Math.atan2(Z + e2 * N * Math.sin(lat), p);
    if (Math.abs(lat2 - lat) < 1e-13) { lat = lat2; break; }
    lat = lat2;
  }

  const N = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
  const h = p / Math.cos(lat) - N;

  const latDeg = lat * 180 / Math.PI;
  const lonDeg = lon * 180 / Math.PI;

  return {
    lat:    latDeg,
    lon:    lonDeg,
    h:      h,
    latDMS: decimalToDMS(latDeg),
    lonDMS: decimalToDMS(lonDeg),
    latStr: formatDMS(latDeg, ['N', 'S']),
    lonStr: formatDMS(lonDeg, ['E', 'W']),
  };
}

// ─────────────────────────────────────────────
// MODULE 2 — GEODETIC → CARTESIAN
// (mirrors Python exactly)
// ─────────────────────────────────────────────

/**
 * Convert Geodetic (lat°, lon°, h) to ECEF Cartesian (X, Y, Z).
 */
function geodeticToCartesian(latDeg, lonDeg, h, ellipsoid) {
  const { a, e2 } = ellipsoid;
  const lat = latDeg * Math.PI / 180;
  const lon = lonDeg * Math.PI / 180;
  const N   = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);

  return {
    X: (N + h) * Math.cos(lat) * Math.cos(lon),
    Y: (N + h) * Math.cos(lat) * Math.sin(lon),
    Z: ((1 - e2) * N + h) * Math.sin(lat),
  };
}

/**
 * Quality check — round-trip RMSE between original XYZ and re-computed XYZ.
 * Mirrors Python quality_check() exactly.
 */
function qualityCheck(X, Y, Z, geoResult, ellipsoid) {
  const r    = geodeticToCartesian(geoResult.lat, geoResult.lon, geoResult.h, ellipsoid);
  const rmse = Math.sqrt(((X - r.X) ** 2 + (Y - r.Y) ** 2 + (Z - r.Z) ** 2) / 3);
  let quality;
  if (rmse < 0.01)  quality = 'Excellent';
  else if (rmse < 0.05) quality = 'Good';
  else              quality = 'Poor';
  return { quality, rmse };
}

// ─────────────────────────────────────────────
// MODULE 3 — BEARING & DISTANCE
// (mirrors Python dist_bearing() exactly)
// ─────────────────────────────────────────────

/**
 * Compute distance and bearing between two plane-coordinate points.
 * @returns { dist, bearing, bearingDMS, dN, dE }
 */
function distanceBearing(N1, E1, N2, E2) {
  const dN   = N2 - N1;
  const dE   = E2 - E1;
  const dist = Math.sqrt(dN ** 2 + dE ** 2);
  const brng = Math.atan2(dE, dN) * 180 / Math.PI;
  return {
    dist,
    bearing:    brng,
    bearingDMS: decimalToDMS(Math.abs(brng)),
    dN,
    dE,
  };
}

// ─────────────────────────────────────────────
// MODULE 4 — SPHERICAL EXCESS & ADJUSTMENT
// (mirrors Python spherical_excess() + weighted_spherical_excess() exactly)
// ─────────────────────────────────────────────

/**
 * Compute spherical excess and adjust triangle angles by weight.
 * Angles A, B, C are in decimal degrees.
 */
function sphericalExcessAdjust(A, B, C, wA, wB, wC, sideA, R) {
  const T    = A + B + C;
  const Br   = B * Math.PI / 180;
  const Cr   = C * Math.PI / 180;

  // Area approximation
  const F    = 0.5 * sideA ** 2 * (Math.sin(Br) * Math.sin(Cr)) /
                                   (Math.sin(Br) + Math.sin(Cr));

  // 1 arc-second in radians
  const arcsecRad = Math.PI / 648000;
  const K    = F / (R ** 2 * Math.sin(arcsecRad));
  const Kadj = 180 + (K / 3600);

  const E    = T - Kadj;   // spherical excess

  const totalWeight = 1 / wA + 1 / wB + 1 / wC;
  const A_adj = A + E * (1 / wA / totalWeight);
  const B_adj = B + E * (1 / wB / totalWeight);
  const C_adj = C + E * (1 / wC / totalWeight);

  return {
    excess:  E,
    A_adj,
    B_adj,
    C_adj,
    sumBefore: T,
    sumAfter:  A_adj + B_adj + C_adj,
    excessDMS: decimalToDMS(Math.abs(E)),
    A_adjDMS:  decimalToDMS(A_adj),
    B_adjDMS:  decimalToDMS(B_adj),
    C_adjDMS:  decimalToDMS(C_adj),
  };
}

// ─────────────────────────────────────────────
// MODULE 5 — UTM JOINT (CROSS-ZONE / CROSS-HEMISPHERE)
// (mirrors Python joint_utm() exactly)
// ─────────────────────────────────────────────

/**
 * Correct northing for hemisphere (Southern hemisphere uses false northing 10,000,000).
 */
function correctHemisphere(northing, hemisphere) {
  return hemisphere.toUpperCase() === 'S' ? 10000000 - northing : northing;
}

/**
 * Approximate easting shift when zone numbers differ.
 * Each UTM zone is 6° wide — ~6 × 111,320 m at equator.
 */
function zoneShift(easting, zone1, zone2) {
  const ZONE_WIDTH_M = 6 * 111320;
  return easting + (zone2 - zone1) * ZONE_WIDTH_M;
}

/**
 * Compute distance and WCB bearing between two UTM points,
 * handling cross-hemisphere and cross-zone cases.
 */
function utmJoint(N1, E1, zone1, hemi1, N2, E2, zone2, hemi2) {
  const n1 = correctHemisphere(N1, hemi1);
  const n2 = correctHemisphere(N2, hemi2);
  let   e2 = E2;
  if (zone1 !== zone2) e2 = zoneShift(E2, zone2, zone1);

  const dN   = n2 - n1;
  const dE   = e2 - E1;
  const dist = Math.sqrt(dN ** 2 + dE ** 2);

  let bearing = Math.atan2(dE, dN) * 180 / Math.PI;
  if (bearing < 0) bearing += 360;

  return {
    dist,
    bearing,
    bearingDMS:  decimalToDMS(bearing),
    dN,
    dE,
    zoneDiff:    zone2 - zone1,
    crossHemi:   hemi1.toUpperCase() !== hemi2.toUpperCase(),
  };
}

// ─────────────────────────────────────────────
// EXPORTS
// ─────────────────────────────────────────────
module.exports = {
  ELLIPSOIDS,
  resolveEllipsoid,
  decimalToDMS,
  dmsToDecimal,
  formatDMS,
  cartesianToGeodetic,
  geodeticToCartesian,
  qualityCheck,
  distanceBearing,
  sphericalExcessAdjust,
  utmJoint,
};
