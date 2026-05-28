// ============================================================
// INITIALIZATION & EVENT LISTENERS
// ============================================================
document.addEventListener('DOMContentLoaded', function () {
    // Inisialisasi peta
    initGoogleMapEmbed();
    initGPS();

    // Tab switching
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.getAttribute('data-tab');
            if (tabName) switchTab(tabName, btn);
        });
    });

    // Tombol hitung reguler
    const btnHitung = document.getElementById('btnHitung');
    if (btnHitung) btnHitung.addEventListener('click', prosesHitung);

    // Tombol GPS pada form penjemputan
    const btnLocate = document.getElementById('btnLocatePicker');
    if (btnLocate) {
        btnLocate.textContent = '📍 Lokasi terkini';
        btnLocate.addEventListener('click', isiLokasiPenjemputanDenganGPS);
    }

    const asalInput = document.getElementById('asal');
    if (asalInput) {
        asalInput.addEventListener('input', () => {
            updateLockButtonVisibility();
            refreshRoutePreview();
        });
    }

    const tujuanInput = document.getElementById('tujuan');
    if (tujuanInput) {
        tujuanInput.addEventListener('input', refreshRoutePreview);
    }

    const controlDestination = document.getElementById('controlDestination');
    if (controlDestination) {
        controlDestination.addEventListener('change', () => {
            const value = controlDestination.value;
            if (value) {
                tujuanInput.value = value;
                refreshRoutePreview();
            }
        });
    }

    const jenisAmbulans = document.getElementById('jenisAmbulans');
    if (jenisAmbulans) {
        jenisAmbulans.addEventListener('change', updateControlDestinationVisibility);
        updateControlDestinationVisibility();
    }

    const btnRefreshGPS = document.getElementById('btnRefreshGPS');
    if (btnRefreshGPS) btnRefreshGPS.addEventListener('click', initGPS);

    const btnLockAsal = document.getElementById('btnLockAsal');
    if (btnLockAsal) {
        btnLockAsal.textContent = '🔒 keep';
        btnLockAsal.addEventListener('click', toggleLockAsal);
    }

    function updateControlDestinationVisibility() {
        const container = document.getElementById('controlDestinationContainer');
        if (!container || !jenisAmbulans) return;
        const isControl = jenisAmbulans.value === 'Transportasi';
        container.classList.toggle('hidden', !isControl);
    }

    function refreshRoutePreview() {
        const sourceValue = document.getElementById('asal')?.value.trim();
        const destValue = document.getElementById('tujuan')?.value.trim();
        if (destValue) {
            if (sourceValue) {
                plotRouteOnMap(sourceValue, destValue);
            } else {
                plotRouteOnMap('', destValue);
            }
        }
    }

    // Tombol SOS cepat & lengkap
    const btnSOSCepat = document.getElementById('btnSOSCepat');
    if (btnSOSCepat) btnSOSCepat.addEventListener('click', kirimSOSCepat);

    const btnSOSLengkap = document.getElementById('btnSOSLengkap');
    if (btnSOSLengkap) btnSOSLengkap.addEventListener('click', prosesSOSLengkap);

    const btnRetryGPS = document.getElementById('btnRetryGPS');
    if (btnRetryGPS) btnRetryGPS.addEventListener('click', initGPS);

    // Tombol copy embed code
    const copyBtn = document.getElementById('copyCodeBtn');
    if (copyBtn) copyBtn.addEventListener('click', copyEmbedCode);

    // mapsKeyBanner removed — API key input UI hidden to simplify UX

    // Event step sudah diatur di event.js, tapi kita pastikan tombol-tombol tersebut ada
    // (sudah di event.js menggunakan id)

    // Deploy tabs functionality
    initDeployTabs();
});

// ============================================================
// DEPLOY TABS FUNCTIONALITY
// ============================================================
function initDeployTabs() {
    const deployTabs = document.querySelectorAll('.deploy-tab');
    
    deployTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetPanel = tab.getAttribute('data-deploy-tab');
            
            // Remove active class from all tabs
            deployTabs.forEach(t => t.classList.remove('active'));
            
            // Add active class to clicked tab
            tab.classList.add('active');
            
            // Hide all panels
            const panels = document.querySelectorAll('.deploy-panel');
            panels.forEach(p => p.classList.remove('active'));
            
            // Show target panel
            const targetElement = document.getElementById('panel-' + targetPanel);
            if (targetElement) {
                targetElement.classList.add('active');
            }
        });
    });
}

// ============================================================
// COPY TO CLIPBOARD FUNCTIONALITY
// ============================================================
function copyToClipboard(elementId) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    // Get the text content (excluding the button)
    const codeBlock = element.cloneNode(true);
    const copyBtn = codeBlock.querySelector('.copy-btn');
    if (copyBtn) copyBtn.remove();
    
    const text = codeBlock.textContent.trim();
    
    navigator.clipboard.writeText(text).then(() => {
        showToast('Kode berhasil disalin ke clipboard!', 'success');
    }).catch(err => {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast('Kode berhasil disalin ke clipboard!', 'success');
        } catch (e) {
            showToast('Gagal menyalin kode. Silakan salin manual.', 'warning');
        }
        document.body.removeChild(textarea);
    });
}
