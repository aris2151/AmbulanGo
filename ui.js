// ============================================================
// UI UTILITIES & GLOBAL FUNCTIONS
// ============================================================
function switchTab(nama, el) {
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    const targetPanel = document.getElementById('panel-' + nama);
    if (targetPanel) targetPanel.classList.add('active');
    el.classList.add('active');
}

function setBackendStatus(message, level = 'info') {
    const el = document.getElementById('backendStatus');
    if (!el) return;
    el.classList.remove('hidden', 'error', 'ok', 'offline');
    if (level === 'error') el.classList.add('error');
    else if (level === 'ok') el.classList.add('ok');
    else if (level === 'offline') el.classList.add('offline');
    const prefix = level === 'ok' ? '✅' : level === 'offline' ? '⚠️' : level === 'error' ? '❌' : 'ℹ️';
    el.textContent = prefix + ' ' + message;
}

function formatRupiah(n) {
    return 'Rp ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Try to fetch driving distance/duration from Google Directions API (client-side).
// Returns { distance_km, duration_text, raw } or null if not available.
async function fetchDrivingInfo(origin, destination) {
    if (!origin || !destination) return null;
    // Prefer localStorage override (user-provided via UI), otherwise use configured key in config.js
    const storedKey = (typeof localStorage !== 'undefined') ? localStorage.getItem('GMAPS_API_KEY') : null;
    const key = (storedKey && storedKey.trim().length > 5) ? storedKey.trim() : (typeof GOOGLE_MAPS_API_KEY !== 'undefined' ? GOOGLE_MAPS_API_KEY : '');
    const hasKey = key && !key.includes('YOUR') && !key.includes('___');
    if (hasKey) {
        try {
            const s = encodeURIComponent(origin);
            const d = encodeURIComponent(destination);
            const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${s}&destination=${d}&mode=driving&key=${key}`;
            const resp = await fetch(url);
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const data = await resp.json();
            if (!data || data.status !== 'OK' || !data.routes || !data.routes.length) return null;
            const leg = data.routes[0].legs[0];
            const distance_m = leg.distance && leg.distance.value ? leg.distance.value : null;
            const duration_s = leg.duration && leg.duration.value ? leg.duration.value : null;
            if (distance_m == null || duration_s == null) return null;
            const distance_km = Math.round((distance_m / 1000) * 10) / 10; // 1 decimal
            const duration_text = leg.duration.text;
            return { distance_km, duration_text, raw: data };
        } catch (e) {
            console.warn('fetchDrivingInfo client-side error', e);
            // fall through to try proxy
        }
    }

    // If no client key or client call failed, try server-side GAS proxy if configured
    if (typeof GAS_API_URL !== 'undefined' && GAS_API_URL && !GAS_API_URL.includes('___YOUR_DEPLOYMENT_ID___')) {
        try {
            const resp = await fetch(GAS_API_URL, {
                method: 'POST',
                mode: 'cors',
                cache: 'no-cache',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'directions', origin: origin, destination: destination })
            });
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const data = await resp.json();
            if (data && data.status === 'success' && typeof data.distance_km !== 'undefined') {
                return { distance_km: data.distance_km, duration_text: data.duration_text, raw: data.raw };
            }
            console.warn('GAS proxy responded with error', data);
            return null;
        } catch (e) {
            console.warn('fetchDrivingInfo proxy error', e);
            return null;
        }
    }

    return null;
}

const geocodeCache = new Map();

function parseLatLng(value) {
    if (!value || typeof value !== 'string') return null;
    const match = /^\s*([-+]?[0-9]*\.?[0-9]+)\s*,\s*([-+]?[0-9]*\.?[0-9]+)\s*$/.exec(value);
    if (!match) return null;
    return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
}

async function geocodeAddress(address) {
    if (!address || typeof address !== 'string') return null;
    const key = address.trim().toLowerCase();
    if (geocodeCache.has(key)) return geocodeCache.get(key);
    try {
        const q = encodeURIComponent(address.trim());
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${q}&limit=1`;
        const response = await fetch(url, { cache: 'no-cache' });
        if (!response.ok) throw new Error('Nominatim error ' + response.status);
        const results = await response.json();
        if (!Array.isArray(results) || !results.length) {
            geocodeCache.set(key, null);
            return null;
        }
        const location = results[0];
        const coords = { lat: parseFloat(location.lat), lng: parseFloat(location.lon) };
        geocodeCache.set(key, coords);
        return coords;
    } catch (err) {
        console.warn('Geocoding error for', address, err);
        geocodeCache.set(key, null);
        return null;
    }
}

// Lookup koordinat untuk kota/kabupaten di seluruh Pulau Jawa (lengkap)
function getCityCoordinates(cityName) {
    const cities = {
        // --- DKI JAKARTA ---
        'jakarta': { lat: -6.2088, lng: 106.8456 },
        'jakarta pusat': { lat: -6.1862, lng: 106.8341 },
        'jakarta selatan': { lat: -6.2615, lng: 106.8106 },
        'jakarta utara': { lat: -6.1388, lng: 106.8640 },
        'jakarta barat': { lat: -6.1678, lng: 106.7628 },
        'jakarta timur': { lat: -6.2250, lng: 106.9007 },
        'kepulauan seribu': { lat: -5.6122, lng: 106.5164 },

        // --- BANTEN ---
        'serang': { lat: -6.1104, lng: 106.1622 },
        'tangerang': { lat: -6.1783, lng: 106.6319 },
        'tangerang selatan': { lat: -6.2899, lng: 106.7175 },
        'cilegon': { lat: -6.0163, lng: 106.0168 },
        'kabupaten serang': { lat: -6.1517, lng: 106.1264 },
        'kabupaten tangerang': { lat: -6.1950, lng: 106.4880 },
        'pandeglang': { lat: -6.3087, lng: 105.8335 },
        'lebak': { lat: -6.5513, lng: 106.2575 },

        // --- JAWA BARAT ---
        'bandung': { lat: -6.9175, lng: 107.6191 },
        'bogor': { lat: -6.5950, lng: 106.8160 },
        'bekasi': { lat: -6.2383, lng: 106.9756 },
        'depok': { lat: -6.4025, lng: 106.7942 },
        'cimahi': { lat: -6.8722, lng: 107.5422 },
        'cirebon': { lat: -6.7063, lng: 108.5570 },
        'sukabumi': { lat: -6.9277, lng: 106.9300 },
        'tasikmalaya': { lat: -7.3274, lng: 108.2207 },
        'banjar': { lat: -7.3719, lng: 108.5434 },
        'kabupaten bandung': { lat: -7.0253, lng: 107.5198 },
        'kabupaten bandung barat': { lat: -6.8402, lng: 107.4468 },
        'kabupaten bekasi': { lat: -6.2410, lng: 107.1353 },
        'kabupaten bogor': { lat: -6.5518, lng: 106.6291 },
        'kabupaten cirebon': { lat: -6.7610, lng: 108.4800 },
        'kabupaten sukabumi': { lat: -6.9859, lng: 106.7628 },
        'kabupaten tasikmalaya': { lat: -7.4938, lng: 108.1514 },
        'ciamis': { lat: -7.3242, lng: 108.3541 },
        'cianjur': { lat: -6.8219, lng: 107.1394 },
        'garut': { lat: -7.2279, lng: 107.9087 },
        'indramayu': { lat: -6.3264, lng: 108.3249 },
        'karawang': { lat: -6.3007, lng: 107.3000 },
        'kuningan': { lat: -6.9764, lng: 108.4839 },
        'majalengka': { lat: -6.8358, lng: 108.2274 },
        'pangandaran': { lat: -7.6814, lng: 108.4942 },
        'purwakarta': { lat: -6.5570, lng: 107.4431 },
        'subang': { lat: -6.5658, lng: 107.7594 },
        'sumedang': { lat: -6.8617, lng: 107.9208 },

        // --- JAWA TENGAH ---
        'semarang': { lat: -6.9667, lng: 110.4167 },
        'salatiga': { lat: -7.3310, lng: 110.4940 },
        'solo': { lat: -7.5755, lng: 110.8249 },
        'surakarta': { lat: -7.5755, lng: 110.8249 },
        'magelang': { lat: -7.4706, lng: 110.2178 },
        'pekalongan': { lat: -6.8886, lng: 109.6753 },
        'tegal': { lat: -6.8694, lng: 109.1250 },
        'kabupaten semarang': { lat: -7.2111, lng: 110.4358 },
        'kabupaten magelang': { lat: -7.5134, lng: 110.1416 },
        'kabupaten pekalongan': { lat: -7.0267, lng: 109.6150 },
        'kabupaten tegal': { lat: -6.9882, lng: 109.1558 },
        'banjarnegara': { lat: -7.3949, lng: 109.6965 },
        'banyumas': { lat: -7.4523, lng: 109.2559 },
        'purwokerto': { lat: -7.4244, lng: 109.2300 },
        'batang': { lat: -6.9189, lng: 109.7289 },
        'blora': { lat: -6.9698, lng: 111.4165 },
        'boyolali': { lat: -7.5317, lng: 110.5964 },
        'brebes': { lat: -6.8732, lng: 109.0390 },
        'cilacap': { lat: -7.7164, lng: 109.0159 },
        'demak': { lat: -6.8911, lng: 110.6389 },
        'grobogan': { lat: -7.0210, lng: 110.9167 },
        'purwodadi': { lat: -7.0877, lng: 110.9177 },
        'jepara': { lat: -6.5888, lng: 110.6689 },
        'karanganyar': { lat: -7.6300, lng: 110.9500 },
        'kebumen': { lat: -7.6744, lng: 109.6583 },
        'kendal': { lat: -6.9247, lng: 110.2031 },
        'klaten': { lat: -7.7028, lng: 110.6033 },
        'kudus': { lat: -6.8048, lng: 110.8406 },
        'pati': { lat: -6.7539, lng: 111.0381 },
        'pemalang': { lat: -6.8894, lng: 109.3817 },
        'purbalingga': { lat: -7.3875, lng: 109.3639 },
        'purworejo': { lat: -7.7125, lng: 110.0078 },
        'rembang': { lat: -6.7083, lng: 111.3392 },
        'sragen': { lat: -7.4262, lng: 111.0223 },
        'sukoharjo': { lat: -7.6781, lng: 110.8353 },
        'temanggung': { lat: -7.3142, lng: 110.1656 },
        'wonogiri': { lat: -7.8483, lng: 110.9256 },
        'wonosobo': { lat: -7.3597, lng: 109.9014 },

        // --- DI YOGYAKARTA ---
        'yogyakarta': { lat: -7.7956, lng: 110.3695 },
        'jogja': { lat: -7.7956, lng: 110.3695 },
        'bantul': { lat: -7.8920, lng: 110.3283 },
        'gunungkidul': { lat: -7.9944, lng: 110.6025 },
        'wonosari': { lat: -7.9656, lng: 110.6019 },
        'kulon progo': { lat: -7.8541, lng: 110.1581 },
        'wates': { lat: -7.8592, lng: 110.1589 },
        'sleman': { lat: -7.7153, lng: 110.3556 },

        // --- JAWA TIMUR ---
        'surabaya': { lat: -7.2575, lng: 112.7521 },
        'malang': { lat: -7.9666, lng: 112.6326 },
        'batu': { lat: -7.8705, lng: 112.5255 },
        'kediri': { lat: -7.8168, lng: 112.0125 },
        'madiun': { lat: -7.6291, lng: 111.5242 },
        'mojokerto': { lat: -7.4726, lng: 112.4381 },
        'pasuruan': { lat: -7.6453, lng: 112.9075 },
        'probolingga': { lat: -7.7543, lng: 113.2159 },
        'blitar': { lat: -8.0983, lng: 112.1681 },
        'kabupaten malang': { lat: -8.1345, lng: 112.5714 },
        'kabupaten kediri': { lat: -7.8286, lng: 112.1287 },
        'kabupaten madiun': { lat: -7.5647, lng: 111.6441 },
        'kabupaten mojokerto': { lat: -7.5458, lng: 112.5186 },
        'kabupaten pasuruan': { lat: -7.6974, lng: 112.8021 },
        'kabupaten probolinggo': { lat: -7.8687, lng: 113.3359 },
        'kabupaten blitar': { lat: -8.1311, lng: 112.2476 },
        'bangkalan': { lat: -7.0455, lng: 112.7483 },
        'banyuwangi': { lat: -8.2192, lng: 114.3691 },
        'bojonegoro': { lat: -7.1504, lng: 111.8818 },
        'bondowoso': { lat: -7.9135, lng: 113.8217 },
        'gresik': { lat: -7.1566, lng: 112.6555 },
        'jember': { lat: -8.1845, lng: 113.6681 },
        'jombang': { lat: -7.5461, lng: 112.2332 },
        'lamongan': { lat: -7.1190, lng: 112.4157 },
        'lumajang': { lat: -8.1332, lng: 113.2227 },
        'magetan': { lat: -7.6534, lng: 111.3323 },
        'nganjuk': { lat: -7.5944, lng: 111.9044 },
        'ngawi': { lat: -7.4042, lng: 111.4448 },
        'pacitan': { lat: -8.1408, lng: 111.1343 },
        'pamekasan': { lat: -7.1627, lng: 113.4812 },
        'ponorogo': { lat: -7.8671, lng: 111.4657 },
        'sampang': { lat: -7.1264, lng: 113.2522 },
        'sidoarjo': { lat: -7.4478, lng: 112.7183 },
        'situbondo': { lat: -7.7011, lng: 113.9961 },
        'sumenep': { lat: -7.0084, lng: 113.8601 },
        'trenggalek': { lat: -8.0436, lng: 111.7136 },
        'tuban': { lat: -6.9031, lng: 112.0465 },
        'tulungagung': { lat: -8.0664, lng: 111.9025 }
    };

    const key = cityName.toLowerCase().trim();
    return cities[key] || null;
}

function haversineDistanceKm(origin, destination) {
    const R = 6371;
    const rad = Math.PI / 180;
    const dLat = (destination.lat - origin.lat) * rad;
    const dLon = (destination.lng - origin.lng) * rad;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
        + Math.cos(origin.lat * rad) * Math.cos(destination.lat * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round((R * c) * 10) / 10;
}

function roundDistance(distance) {
    return Math.round(distance * 10) / 10;
}

// Local estimate but prefer driving distance from Google if available.
async function getLocalEstimate(payload) {
    // Use CONFIG tariffs when available
    const tarifObj = (typeof CONFIG !== 'undefined' && CONFIG.TARIF && CONFIG.TARIF[payload.jenisAmbulans]) ? CONFIG.TARIF[payload.jenisAmbulans] : { dasar: 150000, perKm: 13500 };
    const tarifDasar = tarifObj.dasar;
    const perKm = tarifObj.perKm;
    const waitHours = Number(payload.waktuTunggu) || 0;
    const biayaBariatrik = payload.isBariatrik ? (typeof CONFIG !== 'undefined' ? (CONFIG.CHARGE_BARIATRIK || 150000) : 150000) : 0;

    const baseLokasi = (typeof CONFIG !== 'undefined' && CONFIG.LOKASI_PANGKALAN) ? CONFIG.LOKASI_PANGKALAN : '';
    const asal = payload.asal || '';
    const tujuan = payload.tujuan || '';
    const parsedBaseCoords = parseLatLng(baseLokasi);
    const parsedAsalCoords = parseLatLng(asal);
    const parsedTujuanCoords = parseLatLng(tujuan);

    const [geoBaseCoords, geoAsalCoords, geoTujuanCoords] = await Promise.all([
        parsedBaseCoords ? Promise.resolve(parsedBaseCoords) : geocodeAddress(baseLokasi),
        parsedAsalCoords ? Promise.resolve(parsedAsalCoords) : geocodeAddress(asal),
        parsedTujuanCoords ? Promise.resolve(parsedTujuanCoords) : geocodeAddress(tujuan)
    ]);

    const baseCoords = parsedBaseCoords || geoBaseCoords;
    const asalCoords = parsedAsalCoords || geoAsalCoords;
    const tujuanCoords = parsedTujuanCoords || geoTujuanCoords;

    const ROAD_FACTOR = 1.25;

    // Segment driving distance:
    // Non-PP:  base->asal + asal->tujuan
    // PP:      base->asal + asal->tujuan + tujuan->base
    let jarakJemput = 0; // base -> asal
    let jarakAntar = 0;  // asal -> tujuan
    let jarakBalik = 0;  // tujuan -> base (hanya relevan PP)

    let durasiText = '—';
    let usedGoogleDistance = false;

    // base -> asal
    if (baseLokasi && asal) {
        const dJemput = await fetchDrivingInfo(baseLokasi, asal);
        if (dJemput) {
            jarakJemput = dJemput.distance_km;
            usedGoogleDistance = true;
        }
    }

    // asal -> tujuan
    if (asal && tujuan) {
        const dAntar = await fetchDrivingInfo(asal, tujuan);
        if (dAntar) {
            jarakAntar = dAntar.distance_km;
            durasiText = dAntar.duration_text;
            usedGoogleDistance = true;
        }
    }

    // tujuan -> base (untuk PP)
    if (payload.isPP && baseLokasi && asal && tujuan) {
        const dBalik = await fetchDrivingInfo(tujuan, baseLokasi);
        if (dBalik) {
            jarakBalik = dBalik.distance_km;
            usedGoogleDistance = true;
        }
    }

    const averageSpeedKmh = 35;
    const durationFromDistance = (km) => {
        if (!km || Number.isNaN(km)) return '—';
        const totalMinutes = Math.max(5, Math.round((km / averageSpeedKmh) * 60));
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        if (hours > 0) return `${hours} jam ${minutes} menit`;
        return `${minutes} menit`;
    };

    async function estimateDistanceWithCoords(start, end) {
        if (!start || !end) return null;
        const distance = roundDistance(haversineDistanceKm(start, end) * ROAD_FACTOR);
        return Math.max(1, distance);
    }

    async function estimateSegmentDistance(start, end, textFallback) {
        if (start && end) return estimateDistanceWithCoords(start, end);
        if (start || end) {
            const textLoc = start ? payload.tujuan : payload.asal;
            const coordsLoc = start || end;
            const cityCoords = getCityCoordinates(textLoc);
            if (cityCoords) {
                return Math.max(3, roundDistance(haversineDistanceKm(coordsLoc, cityCoords) * ROAD_FACTOR));
            }
            return null;
        }
        return null;
    }

    // asal -> tujuan fallback
    if (!jarakAntar && asal && tujuan) {
        const estimated = await estimateDistanceWithCoords(asalCoords, tujuanCoords);
        if (estimated) {
            jarakAntar = estimated;
        } else {
            const cityBased = await estimateSegmentDistance(asalCoords, null, tujuan);
            if (cityBased) {
                jarakAntar = cityBased;
            }
        }
    }

    if (!jarakAntar && asal && tujuan) {
        const destLower = tujuan.trim().toLowerCase();
        const kotaBesar = ['jakarta', 'surabaya', 'bandung', 'yogyakarta', 'semarang', 'medan', 'palembang', 'makassar'];
        const adalahKotaBesar = kotaBesar.some(kota => destLower.includes(kota));
        jarakAntar = adalahKotaBesar ? Math.max(100, Math.round(120)) : Math.max(10, Math.round(15));
        console.warn('⚠️ ESTIMASI KASAR: Koordinat tidak tersedia, menggunakan perkiraan jalan berdasarkan tujuan:', jarakAntar, 'km');
    }

    if (!durasiText || durasiText === '—') {
        durasiText = durationFromDistance(jarakAntar);
    }

    // base -> asal
    if (!jarakJemput && baseLokasi && asal) {
        if (baseCoords && asalCoords) {
            jarakJemput = Math.max(1, roundDistance(haversineDistanceKm(baseCoords, asalCoords) * ROAD_FACTOR));
        } else {
            jarakJemput = Math.min(15, Math.max(1, Math.round((baseLokasi.trim().split(/\s+/).length + asal.trim().split(/\s+/).length) * 0.6 + 1)));
        }
    }

    // tujuan -> base (SELALU dihitung karena ambulans harus kembali ke pangkalan)
    if (!jarakBalik && baseLokasi && tujuan) {
        if (tujuanCoords && baseCoords) {
            jarakBalik = Math.max(1, roundDistance(haversineDistanceKm(tujuanCoords, baseCoords) * ROAD_FACTOR));
        } else {
            jarakBalik = Math.min(50, Math.max(2, Math.round((baseLokasi.trim().split(/\s+/).length + tujuan.trim().split(/\s+/).length) * 3 + 2)));
        }
    }

    const totalJarakPP = Math.round((jarakJemput + jarakAntar + jarakBalik) * 10) / 10;
    const totalJarakKendaraan = totalJarakPP;

    let jarakHitung = totalJarakKendaraan;
    if (typeof CONFIG !== 'undefined' && CONFIG.MAKSIMAL_JARAK_KM && jarakHitung > CONFIG.MAKSIMAL_JARAK_KM) {
        jarakHitung = CONFIG.MAKSIMAL_JARAK_KM;
    }

    const tarifJarak = Math.round(jarakHitung * perKm);
    const biayaTunggu = waitHours * (typeof CONFIG !== 'undefined' ? (CONFIG.BIAYA_TUNGGU_PER_JAM || 10000) : 10000);

    const jamNow = new Date().getHours();
    const jamMulai = (typeof CONFIG !== 'undefined' ? CONFIG.JAM_MALAM_MULAI : 22);
    const jamSelesai = (typeof CONFIG !== 'undefined' ? CONFIG.JAM_MALAM_SELESAI : 5);
    const isMalam = (jamNow >= jamMulai || jamNow <= jamSelesai);
    const persenMalam = (typeof CONFIG !== 'undefined' ? CONFIG.SURCHARGE_MALAM_PERSEN : 0.2);
    const subtotal = tarifDasar + tarifJarak;
    const biayaMalam = isMalam ? Math.round(subtotal * persenMalam) : 0;
    const total = subtotal + biayaTunggu + biayaBariatrik + biayaMalam;

    return {
        status: 'success',
        source: usedGoogleDistance ? 'google' : 'local',
        total,
        totalJarak: totalJarakKendaraan,
        jarakHitung,
        durasi: durasiText,
        rincian: {
            tarifDasar,
            tarifJarak,
            biayaTunggu,
            biayaBariatrik,
            biayaMalam
        },
        asalRiil: asal || 'Lokasi Penjemputan Tidak Tersedia',
        tujuanRiil: tujuan || 'Tujuan Tidak Tersedia'
    };
}

function showToast(message, type = 'info', duration = 3200) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.className = `toast show toast-${type}`;
    if (window._ambulanGoToastTimer) clearTimeout(window._ambulanGoToastTimer);
    window._ambulanGoToastTimer = setTimeout(() => {
        toast.className = 'toast hidden';
    }, duration);
}

function setLoading(on) {
    const placeholder = document.getElementById('placeholder');
    const loading = document.getElementById('loading');
    const hasil = document.getElementById('panelHasil');
    const btn = document.getElementById('btnHitung');
    if (placeholder) placeholder.classList.toggle('hidden', on);
    if (loading) loading.classList.toggle('hidden', !on);
    if (hasil) hasil.classList.add('hidden');
    if (btn) btn.disabled = on;
}

function copyEmbedCode() {
    const codeText = `<iframe \n  src="URL_WEB_APP_ANDA_DISINI" \n  allow="geolocation" \n  width="100%" \n  height="750" \n  style="border:none; border-radius:12px; box-shadow: 0 4px 16px rgba(0,0,0,0.15);"\n></iframe>`;
    navigator.clipboard.writeText(codeText)
        .then(() => showToast("Kode iframe berhasil disalin ke clipboard! Tempelkan di bagian 'Embed Code' Google Sites Anda.", 'success'))
        .catch(err => { console.error(err); showToast("Gagal menyalin otomatis. Silakan blok dan salin kode secara manual.", 'danger'); });
}

// API call ke backend GAS via fetch
async function callBackend(methodName, payload, successHandler, failureHandler) {
    // Special-case for estimasi: try GAS proxy first (if configured), then fallback to local estimate.
    if (methodName === 'hitungEstimasi') {
        // If GAS_API_URL looks configured, attempt server-side accurate calculation first
        if (typeof GAS_API_URL !== 'undefined' && GAS_API_URL && !GAS_API_URL.includes('___YOUR_DEPLOYMENT_ID___')) {
            try {
                setBackendStatus('Memeriksa koneksi backend untuk estimasi...', 'info');
                const response = await fetch(GAS_API_URL, {
                    method: 'POST',
                    mode: 'cors',
                    cache: 'no-cache',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: methodName, data: payload })
                });
                if (response.ok) {
                    const result = await response.json();
                    if (result && result.status === 'success') {
                        setBackendStatus('Tersambung (backend estimasi)', 'ok');
                        successHandler(result);
                        return;
                    }
                    console.warn('Backend estimasi merespons error:', result);
                } else {
                    console.warn('Backend estimasi HTTP error', response.status);
                }
            } catch (err) {
                console.warn('Gagal memanggil backend estimasi, fallback ke lokal', err);
            }
        }

        // If developer explicitly disabled GAS or backend call failed, use local estimator
        try {
            const result = await getLocalEstimate(payload);
            setBackendStatus('Estimasi lokal aktif', 'offline');
            successHandler(result);
            return;
        } catch (localErr) {
            console.error('Estimasi lokal gagal', localErr);
            failureHandler(localErr.message || String(localErr));
            return;
        }
    }

    // For non-estimation methods, require USE_GAS to be true and GAS_API_URL configured
    if (typeof USE_GAS !== 'undefined' && !USE_GAS) {
        const message = 'Integrasi backend dinonaktifkan (USE_GAS=false). Operasi ini membutuhkan backend.';
        console.info(message);
        setBackendStatus('Mode offline', 'offline');
        failureHandler(message);
        return;
    }

    if (typeof GAS_API_URL === 'undefined' || GAS_API_URL.includes('___YOUR_DEPLOYMENT_ID___')) {
        const message = 'GAS_API_URL belum diatur. Silakan ganti URL Web App Anda di config.js agar fitur backend dapat berfungsi.';
        console.warn(message);
        setBackendStatus('Belum dikonfigurasi', 'error');
        failureHandler(message);
        return;
    }

    try {
        setBackendStatus('Memeriksa koneksi...', 'info');
        const response = await fetch(GAS_API_URL, {
            method: 'POST',
            mode: 'cors',
            cache: 'no-cache',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: methodName, data: payload })
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        const result = await response.json();
        if (result.status === 'success') {
            setBackendStatus('Tersambung', 'ok');
            successHandler(result);
        } else {
            setBackendStatus('Respons error', 'error');
            failureHandler(result.message || 'Terjadi kesalahan pada server.');
        }
    } catch (err) {
        console.error('Fetch error:', err);
        setBackendStatus('Tidak terhubung', 'error');
        failureHandler(err.message);
    }
}