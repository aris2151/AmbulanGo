// Konfigurasi Global AmbulanGo
// GANTI DENGAN URL WEB APP ANDA SETELAH DEPLOY GAS
// Contoh format URL Web App (Google Apps Script):
// https://script.google.com/macros/s/AKfycbx.../exec
const GAS_API_URL = "https://script.google.com/macros/s/___YOUR_DEPLOYMENT_ID___/exec";

// Jika Anda belum men-deploy Web App atau ingin menonaktifkan integrasi backend
// (mis. saat pengujian lokal), set USE_GAS = false. Untuk layanan Reguler, aplikasi akan
// menggunakan estimasi lokal agar pengguna tetap dapat melihat tarif. Untuk SOS dan Event,
// Aplikasi akan menggunakan fallback WhatsApp seperti biasa.
const USE_GAS = false;

// (Opsional) Jika Anda memiliki API Key Google Maps, masukkan di sini untuk mengambil
// jarak dan durasi rute berkendara secara akurat menggunakan Directions API.
// Contoh: const GOOGLE_MAPS_API_KEY = 'AIzaSy...';
const GOOGLE_MAPS_API_KEY = '___YOUR_GOOGLE_MAPS_API_KEY___';

// Konfigurasi server-side / kebijakan tarif (dipakai untuk perhitungan lokal bila backend mati)
var CONFIG = {
    // ▼ WAJIB: ID Spreadsheet Anda (opsional, untuk backend GAS)
    SPREADSHEET_ID: "1b__1fRVDiv7aSH4QFXEtsnqeVdmfSPEJrJGRgpb4h2o",

    // ▼ Koordinat/Alamat pangkalan ambulans
    LOKASI_PANGKALAN: "Salatiga, Jawa Tengah, Indonesia",

    // ▼ Nomor WhatsApp admin
    NOMOR_WA_ADMIN: "6281225044520",
    NOMOR_WA_SOS:   "6281225044520",

    MAKSIMAL_JARAK_KM:    500,
    RATE_LIMIT_PER_MENIT: 5,

    // Tarif default — dipakai jika Sheet "Tabel_Tarif" tidak ada
    // CATATAN: Pastikan nilai ini sinkron dengan tabel di index.html (panel-tabel-tarif)
    TARIF: {
        "Transportasi":      { dasar: 150000, perKm: 13500 },
        "Emergency Basic":   { dasar: 300000, perKm: 20000 },
        "Emergency Advance": { dasar: 600000, perKm: 25000 },
        "Jenazah":           { dasar: 250000, perKm: 13500 }
    },

    BIAYA_TUNGGU_PER_JAM:   10000,
    CHARGE_BARIATRIK:       150000,
    SURCHARGE_MALAM_PERSEN: 0.20,  // 20%
    JAM_MALAM_MULAI:        22,
    JAM_MALAM_SELESAI:      5
};

const WHATSAPP_NOMOR_ADMIN = CONFIG.NOMOR_WA_ADMIN;
const WHATSAPP_NOMOR_SOS = CONFIG.NOMOR_WA_SOS;
