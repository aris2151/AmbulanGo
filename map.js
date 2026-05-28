// ============================================================
// MAP & GEOLOCATION
// ============================================================
let googleMapIframe = null;
let gpsWatchId = null;
let gpsKoordinat = null;
let gpsSource = null;
const DEFAULT_CENTER = [-7.3310, 110.4940]; // Salatiga default location
let currentCoordinates = DEFAULT_CENTER;

function initGoogleMapEmbed() {
    const mapContainer = document.getElementById('map');
    if (!mapContainer) return;
    mapContainer.innerHTML = '';

    googleMapIframe = document.createElement('iframe');
    googleMapIframe.id = 'googleMapIframe';
    googleMapIframe.className = 'google-map-iframe';
    googleMapIframe.src = getGoogleMapsEmbedUrl(currentCoordinates[0], currentCoordinates[1], 13);
    googleMapIframe.allowFullscreen = true;
    mapContainer.appendChild(googleMapIframe);
}

function getGoogleMapsEmbedUrl(lat, lon, zoom = 15) {
    return `https://maps.google.com/maps?q=${lat},${lon}&z=${zoom}&output=embed`;
}

function getGoogleMapsRouteEmbedUrl(source, destination) {
    const s = encodeURIComponent(source);
    const d = encodeURIComponent(destination);
    return `https://maps.google.com/maps?saddr=${s}&daddr=${d}&z=13&output=embed`;
}

function renderGoogleMap(srcUrl) {
    if (!googleMapIframe) initGoogleMapEmbed();
    googleMapIframe.src = srcUrl;
}

function reverseGeocode(lat, lon, inputId) {
    const inputEl = document.getElementById(inputId);
    if (!inputEl) return;
    inputEl.value = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
    updateLockButtonVisibility();
    fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`)
        .then(res => res.json())
        .then(data => {
            if (data.display_name) {
                let cleanAddr = data.display_name.split(',').slice(0, 5).join(',').trim();
                inputEl.value = cleanAddr;
                updateLockButtonVisibility();
            }
        })
        .catch(err => {
            console.warn("Reverse geocoding error:", err);
        });
}

function updateLocationHint(text) {
    const hint = document.getElementById('currentLocationHint');
    if (hint) hint.textContent = text;
}

function updateMapLocation(lat, lon, label) {
    currentCoordinates = [lat, lon];
    gpsKoordinat = lat + ',' + lon;
    renderGoogleMap(getGoogleMapsEmbedUrl(lat, lon, 16));
}

function plotRouteOnMap(asalAddress, tujuanAddress) {
    if (!googleMapIframe) initGoogleMapEmbed();

    const sourceParam = asalAddress || gpsKoordinat || `${currentCoordinates[0]},${currentCoordinates[1]}`;
    const destinationParam = tujuanAddress || `${currentCoordinates[0]},${currentCoordinates[1]}`;

    if (!sourceParam || !destinationParam) {
        renderGoogleMap(getGoogleMapsEmbedUrl(currentCoordinates[0], currentCoordinates[1], 13));
        return;
    }
    
    // Gunakan zoom level yang lebih rendah (11-12) untuk menampilkan rute dengan lebih baik
    // dan pastikan iframe maps menampilkan rute yang sesuai dengan perhitungan jarak
    renderGoogleMap(getGoogleMapsRouteEmbedUrl(sourceParam, destinationParam));
    
    // Log untuk debugging - pastikan rute yang ditampilkan sesuai
    console.log('Plotting route:', { source: sourceParam, destination: destinationParam });
}

function isiLokasiPenjemputanDenganGPS() {
    if (gpsKoordinat) {
        const [lat, lon] = gpsKoordinat.split(',').map(v => parseFloat(v));
        updateMapLocation(lat, lon, 'Lokasi GPS Terkini');
        reverseGeocode(lat, lon, 'asal');
        updateLocationHint('Alamat penjemputan diisi dari koordinat GPS/estimasi. Periksa dan edit bila perlu.');
        updateLockButtonVisibility();
        const tujuanValue = document.getElementById('tujuan')?.value.trim();
        if (tujuanValue) {
            plotRouteOnMap(gpsKoordinat, tujuanValue);
        }
    } else {
        showToast("Koordinat lokasi Anda belum terdeteksi. Sinkronkan GPS sekarang.", 'warning');
        initGPS();
    }
}

function showLockButton(show) {
    const btn = document.getElementById('btnLockAsal');
    if (!btn) return;
    btn.classList.toggle('hidden', !show);
}

function updateLockButtonVisibility() {
    const asal = document.getElementById('asal');
    if (!asal) return;
    const hasValue = asal.value.trim().length > 0;
    showLockButton(hasValue || asal.readOnly);
}

function setAsalLocked(locked) {
    const asal = document.getElementById('asal');
    const btn = document.getElementById('btnLockAsal');
    if (!asal || !btn) return;
    asal.readOnly = !!locked;
    btn.classList.toggle('hidden', false);
    btn.classList.toggle('active', locked);
    btn.textContent = locked ? '🔓 Locked' : '🔒 Unlocked';
}

function toggleLockAsal() {
    const asal = document.getElementById('asal');
    if (!asal) return;
    setAsalLocked(!asal.readOnly);
}

if (typeof window !== 'undefined') {
    window.showLockButton = showLockButton;
    window.updateLockButtonVisibility = updateLockButtonVisibility;
    window.setAsalLocked = setAsalLocked;
    window.toggleLockAsal = toggleLockAsal;
}

function initGPS() {
    setGPSStatus('detecting', 'Mendeteksi koordinat GPS terkini...');
    updateLocationHint('Mencari lokasi GPS saat ini. Jika tidak berhasil, sistem akan menggunakan estimasi jaringan.');
    if (!navigator.geolocation) {
        fallbackIPGeolocation("Fitur GPS tidak didukung browser ini. Memakai lokasi IP...");
        return;
    }
    if (gpsWatchId !== null && navigator.geolocation.clearWatch) {
        navigator.geolocation.clearWatch(gpsWatchId);
        gpsWatchId = null;
    }
    try {
        gpsWatchId = navigator.geolocation.watchPosition(
            function (pos) {
                const lat = pos.coords.latitude;
                const lon = pos.coords.longitude;
                gpsKoordinat = `${lat},${lon}`;
                gpsSource = 'GPS Satelit Live';
                clearGPSFallback();
                setGPSStatus('success', 'GPS Satelit Aktif & Sinkron ✓');
                const coordsEl = document.getElementById('gpsCoords');
                if (coordsEl) coordsEl.innerHTML = 'Lat: ' + lat.toFixed(6) + ', Lng: ' + lon.toFixed(6);
                updateMapLocation(lat, lon, "Lokasi GPS Anda");
                const asalInput = document.getElementById('asal');
                if (asalInput && asalInput.value.trim() === '') {
                    reverseGeocode(lat, lon, 'asal');
                }
            },
            function (err) {
                console.warn("Sensor GPS diblokir/gagal. Mencoba fallback ke IP Geolocation...", err);
                let errorMsg = 'Sensor GPS tidak diaktifkan. Memakai lokasi IP...';
                if (err.code === 1) errorMsg = 'Akses sensor diblokir Google Sites sandbox. Memakai lokasi IP...';
                showGPSFallback('GPS tidak tersedia secara langsung. Menggunakan estimasi lokasi jaringan sementara. Untuk hasil terbaik, jalankan aplikasi melalui HTTPS atau dalam Google Sites dengan <code>allow="geolocation"</code>.');
                fallbackIPGeolocation(errorMsg);
            },
            { timeout: 10000, enableHighAccuracy: true, maximumAge: 3000 }
        );
    } catch (syncErr) {
        console.warn("Kesalahan sinkronisasi saat memanggil sensor GPS. Menggunakan fallback IP...", syncErr);
        fallbackIPGeolocation("Sensor GPS diblokir. Memakai lokasi IP...");
    }
}

function fallbackIPGeolocation(pesanStatus) {
    setGPSStatus('detecting', pesanStatus);

    const services = [
        {
            url: 'https://geolocation-db.com/json/',
            parse: data => {
                if (data.latitude && data.longitude) {
                    return { lat: data.latitude, lon: data.longitude, city: data.city, region: data.state || data.region };
                }
                return null;
            }
        },
        {
            url: 'https://ipwhois.app/json/',
            parse: data => {
                if (data.latitude && data.longitude) {
                    return { lat: data.latitude, lon: data.longitude, city: data.city, region: data.region };
                }
                return null;
            }
        },
        {
            url: 'https://ipapi.co/json/',
            parse: data => {
                if (data.latitude && data.longitude) {
                    return { lat: data.latitude, lon: data.longitude, city: data.city, region: data.region };
                }
                return null;
            }
        }
    ];

    let index = 0;

    function cobaSumber() {
        if (index >= services.length) {
            console.error("Kedua metode GPS gagal: semua fallback IP gagal.");
            setGPSStatus('error', 'Gagal melacak otomatis. Silakan ketik alamat manual.');
            const coordsEl = document.getElementById('gpsCoords');
            if (coordsEl) coordsEl.innerHTML = '<button onclick="initGPS()" class="btn-retry-gps">Ulangi Coba GPS</button>';
            return;
        }

        const source = services[index++];
        fetch(source.url, { cache: 'no-cache' })
            .then(res => {
                if (!res.ok) throw new Error("HTTP error " + res.status);
                return res.json();
            })
            .then(data => {
                const result = source.parse(data);
                if (!result) throw new Error("Data geolokasi tidak valid dari " + source.url);
                const lat = parseFloat(result.lat);
                const lon = parseFloat(result.lon);
                gpsKoordinat = lat + ',' + lon;
                const region = result.city ? ` (${result.city}${result.region ? ', ' + result.region : ''})` : '';
                setGPSStatus('success', 'Lokasi Estimasi Jaringan Terdeteksi ✓' + region);
                const coordsEl = document.getElementById('gpsCoords');
                if (coordsEl) coordsEl.innerHTML = 'Lat: ' + lat.toFixed(6) + ', Lng: ' + lon.toFixed(6) + ' (Aproksimasi Jaringan)';
                gpsSource = 'Estimasi Jaringan';
                showGPSFallback('Lokasi diperoleh melalui estimasi jaringan. Untuk posisi GPS akurat, <code>allow="geolocation"</code>.');
                updateMapLocation(lat, lon, "Estimasi Lokasi Anda");
                updateLocationHint('Alamat penjemputan dapat menggunakan estimasi jaringan GPS akurat.');
            })
            .catch(err => {
                console.warn("Fallback IP gagal untuk", source.url, err);
                cobaSumber();
            });
    }

    cobaSumber();
}

function showGPSFallback(message) {
    const noticeEl = document.getElementById('gpsFallbackNotice');
    const retryBtn = document.getElementById('btnRetryGPS');
    if (noticeEl) {
        noticeEl.innerHTML = message;
        noticeEl.classList.remove('hidden');
    }
    if (retryBtn) retryBtn.classList.remove('hidden');
}

function clearGPSFallback() {
    const noticeEl = document.getElementById('gpsFallbackNotice');
    const retryBtn = document.getElementById('btnRetryGPS');
    if (noticeEl) noticeEl.classList.add('hidden');
    if (retryBtn) retryBtn.classList.add('hidden');
}

function setGPSStatus(type, msg) {
    const el = document.getElementById('gpsStatus');
    if (!el) return;
    el.className = 'gps-status ' + type;
    el.innerHTML = '<div class="gps-dot"></div><span>' + msg + '</span>';
}
