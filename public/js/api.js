/**
 * GeoSuite Pro — API Client
 * All calls go to the Express backend. Falls back gracefully.
 */

const API_BASE = '/api';

async function apiPost(endpoint, body) {
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'API error');
  return json.data;
}

async function apiPostForm(endpoint, formData) {
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'POST',
    body: formData,  // multipart/form-data
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'API error');
  return json.data;
}

// ─── Module 1 ─────────────────────────────────────────────────────
window.api = {
  cart2geo(X, Y, Z, ellipsoid, a, invf) {
    return apiPost('cart2geo', { X, Y, Z, ellipsoid, a, invf });
  },
  cart2geoBatch(formData) {
    return apiPostForm('cart2geo/batch', formData);
  },

  // ─── Module 2 ─────────────────────────────────────────────────────
  geo2cart(lat, lon, h, ellipsoid, a, invf) {
    return apiPost('geo2cart', { lat, lon, h, ellipsoid, a, invf });
  },
  geo2cartDMS(latD, latM, latS, latDir, lonD, lonM, lonS, lonDir, h, ellipsoid, a, invf) {
    return apiPost('geo2cart', { latD, latM, latS, latDir, lonD, lonM, lonS, lonDir, h, ellipsoid, a, invf });
  },
  geo2cartBatch(formData) {
    return apiPostForm('geo2cart/batch', formData);
  },

  // ─── Module 3 ─────────────────────────────────────────────────────
  bearing(N1, E1, N2, E2) {
    return apiPost('bearing', { N1, E1, N2, E2 });
  },
  bearingBatch(formData) {
    return apiPostForm('bearing/batch', formData);
  },

  // ─── Module 4 ─────────────────────────────────────────────────────
  spherical(AD, AM, AS, BD, BM, BS, CD, CM, CS, wA, wB, wC, sideA, R) {
    return apiPost('spherical', { AD, AM, AS, BD, BM, BS, CD, CM, CS, wA, wB, wC, sideA, R });
  },
  sphericalBatch(formData) {
    return apiPostForm('spherical/batch', formData);
  },

  // ─── Module 5 ─────────────────────────────────────────────────────
  utm(N1, E1, zone1, hemi1, N2, E2, zone2, hemi2) {
    return apiPost('utm', { N1, E1, zone1, hemi1, N2, E2, zone2, hemi2 });
  },
  utmBatch(formData) {
    return apiPostForm('utm/batch', formData);
  },

  // ─── Ellipsoids list ──────────────────────────────────────────────
  async ellipsoids() {
    const res = await fetch(`${API_BASE}/ellipsoids`);
    const json = await res.json();
    return json.data;
  },
};
