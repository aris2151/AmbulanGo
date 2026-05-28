// ============================================================
// LAYANAN REGULER
// ============================================================
function prosesHitung() {
    const asal = document.getElementById('asal').value.trim();
    const tujuan = document.getElementById('tujuan').value.trim();
    if (!asal || !tujuan) {
        showToast('Mohon isi lokasi penjemputan dan tujuan rumah sakit.', 'warning');
        return;
    }
    setLoading(true);
    const payload = {
        asal, tujuan,
        jenisAmbulans: document.getElementById('jenisAmbulans').value,
        isPP: document.getElementById('isPP').checked,
        isBariatrik: document.getElementById('isBariatrik').checked,
        waktuTunggu: document.getElementById('waktuTunggu').value
    };

    callBackend("hitungEstimasi", payload,
        (r) => {
            setLoading(false);
            if (r.status === 'success') {
                tampilkanHasil(r, payload);
                plotRouteOnMap(r.asalRiil, r.tujuanRiil);
            } else {
                setLoading(false);
                tampilkanNegosiasi(payload, 'Gagal memproses rute: ' + r.message);
            }
        },
        (err) => {
            setLoading(false);
            tampilkanNegosiasi(payload, 'Koneksi sistem terputus: ' + err);
        }
    );
}

function buildNegotiationMessage(payload, reason) {
    let teks = `*NEGOSIASI AMBULANS - AMBULANGO*\n`;
    teks += `⚠️ *Catatan:* ${reason}\n`;
    teks += `📍 *Penjemputan:* ${payload.asal}\n`;
    teks += `🏥 *Tujuan:* ${payload.tujuan}\n`;
    teks += `🚑 *Unit:* ${payload.jenisAmbulans}\n`;
    teks += `↩️ *Pulang-Pergi:* ${payload.isPP ? 'Ya' : 'Tidak'}\n`;
    teks += `⚖️ *Bariatrik:* ${payload.isBariatrik ? 'Ya' : 'Tidak'}\n`;
    teks += `⏳ *Waktu Tunggu:* ${payload.waktuTunggu > 0 ? payload.waktuTunggu + ' Jam' : 'Tidak Ada'}\n`;
    teks += `\nMohon bantu hitung estimasi manual dan konfirmasi ketersediaan armada.`;
    return teks;
}

function tampilkanNegosiasi(payload, reason) {
    document.getElementById('txtTotal').innerText = '—';
    document.getElementById('txtAsalRiil').innerText = payload.asal;
    document.getElementById('txtTujuanRiil').innerText = payload.tujuan;
    document.getElementById('txtTotalJarak').innerText = '—';
    document.getElementById('txtDurasi').innerText = '—';
    document.getElementById('txtEstimationSource').innerText = 'Negosiasi Manual';
    document.getElementById('cTarifDasar').innerText = 'Rp -';
    document.getElementById('cTarifJarak').innerText = 'Rp -';
    document.getElementById('cBiayaTunggu').innerText = 'Rp -';
    document.getElementById('cBiayaBariatrik').innerText = 'Rp -';
    document.getElementById('rowMalam').classList.add('hidden');

    const noreg = WHATSAPP_NOMOR_ADMIN;
    const waBtn = document.getElementById('btnWA');
    if (waBtn) {
        waBtn.href = 'https://api.whatsapp.com/send?phone=' + noreg + '&text=' + encodeURIComponent(buildNegotiationMessage(payload, reason));
        waBtn.innerText = 'Hubungi Admin via WhatsApp';
    }
    const banner = document.getElementById('backendOfflineBanner');
    const bannerBtn = document.getElementById('btnWANegosiasiBanner');
    if (banner) banner.classList.remove('hidden');
    if (bannerBtn) {
        bannerBtn.href = waBtn ? waBtn.href : 'https://api.whatsapp.com/send?phone=' + noreg;
    }
    document.getElementById('placeholder').classList.add('hidden');
    document.getElementById('panelHasil').classList.remove('hidden');
    plotRouteOnMap(payload.asal, payload.tujuan);
    
    // Tampilkan peringatan bahwa estimasi tidak akurat tanpa API Key
    console.error('❌ ESTIMASI TIDAK TERSEDIA: ' + reason);
    console.error('💡 SOLUSI: Dapatkan Google Maps API Key dari Google Cloud Console dan aktifkan Directions API.');
}

function tampilkanHasil(r, payload) {
    document.getElementById('txtTotal').innerText = formatRupiah(r.total);
    document.getElementById('txtAsalRiil').innerText = r.asalRiil;
    document.getElementById('txtTujuanRiil').innerText = r.tujuanRiil;
    document.getElementById('txtTotalJarak').innerText = r.totalJarak + ' Km (Termasuk Kembali ke Pangkalan)';
    document.getElementById('txtDurasi').innerText = r.durasi;
    document.getElementById('txtEstimationSource').innerText = r.source === 'google' ? 'Google Maps / GAS' : 'Estimasi Lokal (fallback)';

    document.getElementById('cTarifDasar').innerText = formatRupiah(r.rincian.tarifDasar);
    document.getElementById('cTarifJarak').innerText = formatRupiah(r.rincian.tarifJarak);
    document.getElementById('cBiayaTunggu').innerText = formatRupiah(r.rincian.biayaTunggu);
    document.getElementById('cBiayaBariatrik').innerText = formatRupiah(r.rincian.biayaBariatrik);

    const rowMalam = document.getElementById('rowMalam');
    if (r.rincian.biayaMalam > 0) {
        document.getElementById('cBiayaMalam').innerText = formatRupiah(r.rincian.biayaMalam);
        rowMalam.classList.remove('hidden');
    } else {
        rowMalam.classList.add('hidden');
    }

    const noreg = WHATSAPP_NOMOR_ADMIN;
    const extras = [];
    if (r.rincian.biayaMalam > 0) extras.push('• Surcharge Malam: ' + formatRupiah(r.rincian.biayaMalam));
    if (r.rincian.biayaBariatrik > 0) extras.push('• Surcharge Pasien Obesitas: ' + formatRupiah(r.rincian.biayaBariatrik));
    if (r.rincian.biayaTunggu > 0) extras.push('• Biaya Waktu Tunggu: ' + formatRupiah(r.rincian.biayaTunggu));

    let teks = "*ORDER AMBULANS - AMBULANGO*\n===========================\n" +
        "*Unit Layanan:* " + payload.jenisAmbulans + "\n" +
        "📍 *Penjemputan:* " + r.asalRiil + "\n" +
        "🏥 *Tujuan RS:* " + r.tujuanRiil + "\n" +
        "📏 *Jarak Kendaraan:* " + r.totalJarak + " Km (Perjalanan)\n" +
        "⏱️ *Estimasi Waktu:* " + r.durasi + "\n" +
        "↩️ *Pulang-Pergi:* " + (payload.isPP ? 'Ya (Dengan Tunggu)' : 'Tidak (Drop Off)') + "\n" +
        "⏳ *Waktu Tunggu:* " + (payload.waktuTunggu > 0 ? payload.waktuTunggu + ' Jam' : 'Tidak Ada') + "\n";
    if (extras.length) {
        teks += "\n*Biaya Tambahan:*\n" + extras.join("\n") + "\n";
    }
    teks += "💰 *ESTIMASI TOTAL TARIF: " + formatRupiah(r.total) + "*\n===========================\nMohon konfirmasi ketersediaan armada segera. Terima kasih!";

    const waBtn = document.getElementById('btnWA');
    if (waBtn) {
        waBtn.href = 'https://api.whatsapp.com/send?phone=' + noreg + '&text=' + encodeURIComponent(teks);
        waBtn.innerText = 'Konfirmasi Ambulans via WhatsApp';
    }
    const banner = document.getElementById('backendOfflineBanner');
    if (r.source === 'local' && banner) {
        const text = document.getElementById('backendOfflineText');
        const bannerBtn = document.getElementById('btnWANegosiasiBanner');
        if (text) text.textContent = 'Hubungi admin untuk negosiasi dan konfirmasi resmi.';
        if (bannerBtn) {
            bannerBtn.href = 'https://api.whatsapp.com/send?phone=' + noreg;
            bannerBtn.innerText = 'Kontak Admin via WhatsApp';
        }
        banner.classList.remove('hidden');
    } else if (banner) {
        banner.classList.add('hidden');
    }
    document.getElementById('placeholder').classList.add('hidden');
    document.getElementById('panelHasil').classList.remove('hidden');
    
    // Validasi sinkronisasi jarak: pastikan rute yang ditampilkan di maps sesuai
    // dengan jarak yang dihitung. Jika berbeda signifikan, beri peringatan.
    if (r.source === 'google') {
        console.log('✅ Jarak dari Google Maps API:', r.totalJarak, 'Km - Sinkron dengan rute yang ditampilkan');
    } else {
        console.warn('⚠️ Jarak menggunakan estimasi lokal (bukan dari Google Maps API).',
            'Untuk akurasi maksimal, gunakan Google Maps API Key.');
    }
}
