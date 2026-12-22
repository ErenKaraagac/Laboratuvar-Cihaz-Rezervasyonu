let yuklenenCihazlar = [];
let aktifSayfa = 1;
const SAYFA_LIMITI = 6;
let detaySeciliCihaz = null;
let aramaDebounceTimer = null;

document.addEventListener('DOMContentLoaded', () => {
  oturumuKontrolEt();
  laboratuvarlariYukle();
  cihazlariYukle(1);

  document.getElementById('laboratuvar-filtre').addEventListener('change', () => {
    aktifSayfa = 1;
    cihazlariYukle(1);
  });

  document.getElementById('cihaz-arama').addEventListener('input', () => {
    clearTimeout(aramaDebounceTimer);
    aramaDebounceTimer = setTimeout(() => {
      aktifSayfa = 1;
      cihazlariYukle(1);
    }, 300);
  });

  document.getElementById('durum-filtre').addEventListener('change', () => {
    aktifSayfa = 1;
    cihazlariYukle(1);
  });

  document.getElementById('admin-rez-durum-filtre').addEventListener('change', () => {
    adminRezervasyonlariniYukle();
  });

  document.getElementById('login-form').addEventListener('submit', girisFormuGonder);
  document.getElementById('register-form').addEventListener('submit', kayitFormuGonder);
  document.getElementById('rezervasyon-form').addEventListener('submit', rezervasyonFormuGonder);

  const cihazForm = document.getElementById('cihaz-form');
  if (cihazForm) {
    cihazForm.addEventListener('submit', cihazFormGonder);
  }

  const yeniCihazBtn = document.getElementById('btn-yeni-cihaz');
  if (yeniCihazBtn) {
    yeniCihazBtn.addEventListener('click', () => cihazFormModalAc(null));
  }

  const detayRezBtn = document.getElementById('detay-rezervasyon-btn');
  if (detayRezBtn) {
    detayRezBtn.addEventListener('click', () => {
      if (!detaySeciliCihaz || detaySeciliCihaz.durum !== 'musait') return;
      const secilen = detaySeciliCihaz;
      yeniModalKapat('cihaz-detay-modal');
      rezervasyonModalAc(secilen.id, secilen);
    });
  }

  document.getElementById('rez-baslangic').addEventListener('change', (e) => {
    const bitisInput = document.getElementById('rez-bitis');
    bitisInput.min = e.target.value;
    if (bitisInput.value && bitisInput.value <= e.target.value) {
      bitisInput.value = '';
    }
  });

  document.getElementById('auth-modal').addEventListener('click', (e) => {
    if (e.target.id === 'auth-modal') modalKapat();
  });

  document.getElementById('rezervasyon-modal').addEventListener('click', (e) => {
    if (e.target.id === 'rezervasyon-modal') rezervasyonModalKapat();
  });

  document.querySelectorAll('[data-modal-kapat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      yeniModalKapat(btn.dataset.modalKapat);
    });
  });

  const detayModal = document.getElementById('cihaz-detay-modal');
  if (detayModal) {
    detayModal.addEventListener('click', (e) => {
      if (e.target.id === 'cihaz-detay-modal') yeniModalKapat('cihaz-detay-modal');
    });
  }

  const formModal = document.getElementById('cihaz-form-modal');
  if (formModal) {
    formModal.addEventListener('click', (e) => {
      if (e.target.id === 'cihaz-form-modal') yeniModalKapat('cihaz-form-modal');
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      modalKapat();
      rezervasyonModalKapat();
      yeniModalKapat('cihaz-detay-modal');
      yeniModalKapat('cihaz-form-modal');
    }
  });
});

function metinTemizle(metin) {
  if (metin === null || metin === undefined) return '';
  const div = document.createElement('div');
  div.textContent = String(metin);
  return div.innerHTML;
}

function attrTemizle(metin) {
  return String(metin ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function yeniModalKapat(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('hidden');
}

function yerelDatetimeInputFormatla(tarih) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${tarih.getFullYear()}-${pad(tarih.getMonth() + 1)}-${pad(tarih.getDate())}T${pad(tarih.getHours())}:${pad(tarih.getMinutes())}`;
}

function tarihSaatFormatla(tarihMetni) {
  if (!tarihMetni) return '-';
  const tarih = new Date(tarihMetni);
  if (Number.isNaN(tarih.getTime())) return metinTemizle(tarihMetni);

  return tarih.toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// --- Oturum & Token Yönetimi ---
function tokenGetir() {
  return localStorage.getItem('lab_token');
}

function kullaniciGetir() {
  const veri = localStorage.getItem('lab_kullanici');
  return veri ? JSON.parse(veri) : null;
}

function adminMi() {
  const kullanici = kullaniciGetir();
  return Boolean(kullanici && tokenGetir() && kullanici.rol === 'admin');
}

function oturumKaydet(token, kullanici) {
  localStorage.setItem('lab_token', token);
  localStorage.setItem('lab_kullanici', JSON.stringify(kullanici));
  navbarGuncelle();
  rezervasyonlarimiYukle();
  if (kullanici.rol === 'admin') {
    adminVerileriniYukle();
  }
}

function cikisYap() {
  localStorage.removeItem('lab_token');
  localStorage.removeItem('lab_kullanici');
  navbarGuncelle();
  rezervasyonlarimiYukle();
}

function navbarGuncelle() {
  const authNav = document.getElementById('auth-nav');
  const adminLink = document.getElementById('nav-admin-link');
  const adminPanel = document.getElementById('admin-panel');
  const kullanici = kullaniciGetir();

  if (kullanici && tokenGetir()) {
    const rolEtiketi = kullanici.rol === 'admin' ? ' (Admin)' : '';
    authNav.innerHTML = `
      <span class="user-badge">Merhaba, ${metinTemizle(kullanici.ad_soyad)}${rolEtiketi}</span>
      <button type="button" class="btn-nav-outline" onclick="cikisYap()">Çıkış Yap</button>
    `;

    if (kullanici.rol === 'admin') {
      adminLink.classList.remove('hidden');
      adminPanel.classList.remove('hidden');
    } else {
      adminLink.classList.add('hidden');
      adminPanel.classList.add('hidden');
    }
  } else {
    authNav.innerHTML = `
      <button type="button" class="btn-nav-outline" onclick="modalAc('login')">Giriş Yap</button>
      <button type="button" class="btn-nav-solid" onclick="modalAc('register')">Kayıt Ol</button>
    `;
    adminLink.classList.add('hidden');
    adminPanel.classList.add('hidden');
  }
}

async function oturumuKontrolEt() {
  navbarGuncelle();
  const token = tokenGetir();

  if (!token) {
    rezervasyonlarimiYukle();
    return;
  }

  try {
    const yanit = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const sonuc = await yanit.json();

    if (yanit.ok && sonuc.basarili) {
      localStorage.setItem('lab_kullanici', JSON.stringify(sonuc.kullanici));
      navbarGuncelle();
      rezervasyonlarimiYukle();
      if (sonuc.kullanici.rol === 'admin') {
        adminVerileriniYukle();
      }
    } else {
      cikisYap();
    }
  } catch (error) {
    console.error('Oturum doğrulama hatası:', error);
  }
}

// --- Giriş / Kayıt Modal İşlemleri ---
function modalAc(sekme = 'login') {
  document.getElementById('auth-modal').classList.remove('hidden');
  sekmeDegistir(sekme);
}

function modalKapat() {
  document.getElementById('auth-modal').classList.add('hidden');
  mesajGizle();
}

function sekmeDegistir(sekme) {
  mesajGizle();
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');

  if (sekme === 'login') {
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
  } else {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    tabLogin.classList.remove('active');
    tabRegister.classList.add('active');
  }
}

function mesajGoster(metin, tip = 'error') {
  const kutu = document.getElementById('auth-mesaj');
  kutu.textContent = metin;
  kutu.className = `auth-alert ${tip}`;
}

function mesajGizle() {
  const kutu = document.getElementById('auth-mesaj');
  kutu.className = 'auth-alert hidden';
  kutu.textContent = '';
}

async function girisFormuGonder(e) {
  e.preventDefault();
  mesajGizle();

  const email = document.getElementById('login-email').value;
  const sifre = document.getElementById('login-sifre').value;

  try {
    const yanit = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, sifre })
    });
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      mesajGoster(sonuc.mesaj || 'Giriş yapılamadı.', 'error');
      return;
    }

    oturumKaydet(sonuc.token, sonuc.kullanici);
    e.target.reset();
    modalKapat();
  } catch (error) {
    mesajGoster('Sunucuya bağlanılamadı.', 'error');
  }
}

async function kayitFormuGonder(e) {
  e.preventDefault();
  mesajGizle();

  const ad_soyad = document.getElementById('reg-ad').value;
  const email = document.getElementById('reg-email').value;
  const bolum = document.getElementById('reg-bolum').value;
  const sifre = document.getElementById('reg-sifre').value;

  try {
    const yanit = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ad_soyad, email, bolum, sifre })
    });
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      mesajGoster(sonuc.mesaj || 'Kayıt oluşturulamadı.', 'error');
      return;
    }

    e.target.reset();
    sekmeDegistir('login');
    document.getElementById('login-email').value = email;
    mesajGoster('Kayıt başarılı! Şimdi şifrenizle giriş yapabilirsiniz.', 'success');
  } catch (error) {
    mesajGoster('Sunucuya bağlanılamadı.', 'error');
  }
}

// --- Rezervasyon Modal İşlemleri ---
function rezervasyonMesajGoster(metin, tip = 'error') {
  const kutu = document.getElementById('rez-mesaj');
  kutu.textContent = metin;
  kutu.className = `auth-alert ${tip}`;
}

function rezervasyonMesajGizle() {
  const kutu = document.getElementById('rez-mesaj');
  kutu.className = 'auth-alert hidden';
  kutu.textContent = '';
}

function rezervasyonModalAc(cihazId, cihazBilgisi = null) {
  if (!tokenGetir()) {
    modalAc('login');
    mesajGoster('Rezervasyon oluşturmak için önce giriş yapmalısınız.', 'error');
    return;
  }

  const cihaz = cihazBilgisi || yuklenenCihazlar.find((c) => c.id === cihazId);
  if (!cihaz) return;

  rezervasyonMesajGizle();
  document.getElementById('rezervasyon-form').reset();
  document.getElementById('rez-cihaz-id').value = cihaz.id;

  document.getElementById('rez-cihaz-bilgi').innerHTML = `
    <strong>${metinTemizle(cihaz.ad)}</strong>
    <small>${metinTemizle(cihaz.model || '-')} • ${metinTemizle(cihaz.laboratuvar_adi || '-')}</small>
  `;

  const simdi = new Date();
  const varsayilanBaslangic = new Date(simdi.getTime() + 60 * 60 * 1000);
  varsayilanBaslangic.setMinutes(0, 0, 0);
  const varsayilanBitis = new Date(varsayilanBaslangic.getTime() + 2 * 60 * 60 * 1000);

  const minDeger = yerelDatetimeInputFormatla(simdi);
  const baslangicInput = document.getElementById('rez-baslangic');
  const bitisInput = document.getElementById('rez-bitis');

  baslangicInput.min = minDeger;
  baslangicInput.value = yerelDatetimeInputFormatla(varsayilanBaslangic);
  bitisInput.min = baslangicInput.value;
  bitisInput.value = yerelDatetimeInputFormatla(varsayilanBitis);

  document.getElementById('rezervasyon-modal').classList.remove('hidden');
}

function rezervasyonModalKapat() {
  document.getElementById('rezervasyon-modal').classList.add('hidden');
  rezervasyonMesajGizle();
}

async function rezervasyonFormuGonder(e) {
  e.preventDefault();
  rezervasyonMesajGizle();

  const token = tokenGetir();
  if (!token) {
    rezervasyonModalKapat();
    modalAc('login');
    mesajGoster('Oturumunuz sonlanmış. Lütfen tekrar giriş yapın.', 'error');
    return;
  }

  const cihaz_id = Number(document.getElementById('rez-cihaz-id').value);
  const baslangic_zamani = document.getElementById('rez-baslangic').value;
  const bitis_zamani = document.getElementById('rez-bitis').value;
  const amac = document.getElementById('rez-amac').value;

  if (new Date(bitis_zamani) <= new Date(baslangic_zamani)) {
    rezervasyonMesajGoster('Bitiş zamanı, başlangıç zamanından sonra olmalıdır.', 'error');
    return;
  }

  const submitBtn = document.getElementById('rez-submit-btn');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Oluşturuluyor...';

  try {
    const yanit = await fetch('/api/rezervasyonlar', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        cihaz_id,
        baslangic_zamani,
        bitis_zamani,
        amac
      })
    });

    const sonuc = await yanit.json();

    if (yanit.status === 401) {
      cikisYap();
      rezervasyonModalKapat();
      modalAc('login');
      mesajGoster(sonuc.mesaj || 'Oturum süreniz doldu, tekrar giriş yapın.', 'error');
      return;
    }

    if (!yanit.ok || !sonuc.basarili) {
      rezervasyonMesajGoster(sonuc.mesaj || 'Rezervasyon oluşturulamadı.', 'error');
      return;
    }

    rezervasyonMesajGoster(sonuc.mesaj, 'success');
    e.target.reset();
    rezervasyonlarimiYukle();
    if (adminMi()) {
      adminRezervasyonlariniYukle();
    }

    setTimeout(() => {
      rezervasyonModalKapat();
    }, 1200);
  } catch (error) {
    rezervasyonMesajGoster('Sunucuya bağlanılamadı.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Rezervasyonu Onayla';
  }
}

// --- Cihaz Detay Modalı (GET /api/cihazlar/:id) ---
async function cihazDetayAc(cihazId) {
  const modal = document.getElementById('cihaz-detay-modal');
  const icerik = document.getElementById('detay-modal-icerik');
  const baslik = document.getElementById('detay-modal-baslik');
  const rezBtn = document.getElementById('detay-rezervasyon-btn');
  if (!modal || !icerik) return;

  detaySeciliCihaz = null;
  baslik.textContent = 'Cihaz Detayı';
  icerik.innerHTML = '<p class="placeholder-text">Yükleniyor...</p>';
  if (rezBtn) {
    rezBtn.disabled = true;
    rezBtn.textContent = 'Yükleniyor...';
  }

  modal.classList.remove('hidden');

  try {
    const yanit = await fetch(`/api/cihazlar/${cihazId}`);
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      icerik.innerHTML = `<p class="auth-alert error">${metinTemizle(sonuc.mesaj || 'Cihaz detayı getirilemedi.')}</p>`;
      if (rezBtn) rezBtn.textContent = 'Rezervasyon Yap';
      return;
    }

    const cihaz = sonuc.cihaz;
    const durum = durumBilgisiGetir(cihaz.durum);
    detaySeciliCihaz = cihaz;
    baslik.textContent = cihaz.ad;

    if (rezBtn) {
      rezBtn.disabled = !durum.rezerveEdilebilir;
      rezBtn.textContent = durum.rezerveEdilebilir ? 'Rezervasyon Yap' : 'Şu An Kullanılamaz';
    }

    const slotlar = sonuc.yaklasan_rezervasyonlar || [];
    const slotHtml = slotlar.length > 0
      ? `<ul class="lr-slot-list">${slotlar
          .map((s) => {
            const rezDurum = rezervasyonDurumBilgisiGetir(s.durum);
            return `<li>${tarihSaatFormatla(s.baslangic_zamani)} – ${tarihSaatFormatla(s.bitis_zamani)} (${metinTemizle(rezDurum.etiket)})</li>`;
          })
          .join('')}</ul>`
      : '<p class="muted-text">Yaklaşan aktif rezervasyon bulunmuyor.</p>';

    icerik.innerHTML = `
      <div class="lr-detail-grid">
        <div class="lr-detail-item">
          <strong>Durum</strong>
          <span class="badge ${durum.sinif}">${durum.etiket}</span>
        </div>
        <div class="lr-detail-item">
          <strong>Model</strong>
          <span>${metinTemizle(cihaz.model || '-')}</span>
        </div>
        <div class="lr-detail-item">
          <strong>Seri No</strong>
          <span>${metinTemizle(cihaz.seri_no || '-')}</span>
        </div>
        <div class="lr-detail-item">
          <strong>Laboratuvar</strong>
          <span>${metinTemizle(cihaz.laboratuvar_adi || '-')} (${metinTemizle(cihaz.laboratuvar_konumu || '-')})</span>
        </div>
      </div>

      <div class="lr-detail-item">
        <strong>Açıklama</strong>
        <p>${metinTemizle(cihaz.aciklama || 'Açıklama girilmemiş.')}</p>
      </div>

      <div class="lr-detail-item">
        <strong>Yaklaşan Dolu Saatler</strong>
        ${slotHtml}
      </div>
    `;
  } catch (error) {
    console.error('Cihaz detay hatası:', error);
    icerik.innerHTML = '<p class="auth-alert error">Sunucuya bağlanılamadı.</p>';
    if (rezBtn) rezBtn.textContent = 'Rezervasyon Yap';
  }
}

// --- Kullanıcının Rezervasyonlarını Listeleme ve İptal Etme ---
function rezervasyonDurumBilgisiGetir(durum) {
  switch (durum) {
    case 'beklemede':
      return { etiket: 'Beklemede', sinif: 'badge-bakimda', iptalEdilebilir: true };
    case 'onaylandi':
      return { etiket: 'Onaylandı', sinif: 'badge-musait', iptalEdilebilir: true };
    case 'iptal':
      return { etiket: 'İptal Edildi', sinif: 'badge-arizali', iptalEdilebilir: false };
    case 'tamamlandi':
      return { etiket: 'Tamamlandı', sinif: 'badge-tamamlandi', iptalEdilebilir: false };
    default:
      return { etiket: durum || 'Bilinmiyor', sinif: 'badge-bakimda', iptalEdilebilir: false };
  }
}

async function rezervasyonlarimiYukle() {
  const listeAlani = document.getElementById('rezervasyon-listesi');
  const sayacAlani = document.getElementById('rezervasyon-sayac');
  const yenileBtn = document.getElementById('rez-yenile-btn');
  const token = tokenGetir();

  if (!token) {
    sayacAlani.textContent = '';
    yenileBtn.classList.add('hidden');
    listeAlani.innerHTML = `
      <div class="login-prompt-box">
        <p class="muted-text">Oluşturduğunuz rezervasyonları görüntülemek ve yönetmek için giriş yapmalısınız.</p>
        <button type="button" class="btn-rezerve" style="max-width: 200px;" onclick="modalAc('login')">Giriş Yap</button>
      </div>
    `;
    return;
  }

  yenileBtn.classList.remove('hidden');
  listeAlani.innerHTML = '<p class="placeholder-text">Rezervasyonlarınız yükleniyor...</p>';

  try {
    const yanit = await fetch('/api/rezervasyonlar/benim', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const sonuc = await yanit.json();

    if (yanit.status === 401) {
      cikisYap();
      return;
    }

    if (!yanit.ok || !sonuc.basarili) {
      throw new Error(sonuc.mesaj || 'Rezervasyonlar alınamadı.');
    }

    sayacAlani.textContent = `Toplam ${sonuc.toplam} rezervasyon kaydı`;

    if (sonuc.veriler.length === 0) {
      listeAlani.innerHTML = '<p class="placeholder-text">Henüz oluşturulmuş bir rezervasyonunuz bulunmuyor.</p>';
      return;
    }

    listeAlani.innerHTML = sonuc.veriler
      .map((rez) => {
        const durum = rezervasyonDurumBilgisiGetir(rez.durum);

        return `
          <article class="cihaz-card">
            <div class="card-header">
              <h4>${metinTemizle(rez.cihaz_adi)}</h4>
              <span class="badge ${durum.sinif}">${durum.etiket}</span>
            </div>

            <p class="card-model">
              <strong>Model:</strong> ${metinTemizle(rez.cihaz_model || '-')} • <strong>Laboratuvar:</strong> ${metinTemizle(rez.laboratuvar_adi || '-')}
            </p>

            <div class="rez-time-box">
              <span><strong>Başlangıç:</strong> ${tarihSaatFormatla(rez.baslangic_zamani)}</span>
              <span><strong>Bitiş:</strong> ${tarihSaatFormatla(rez.bitis_zamani)}</span>
            </div>

            ${rez.amac ? `<p class="card-desc"><strong>Amaç:</strong> ${metinTemizle(rez.amac)}</p>` : ''}

            ${
              durum.iptalEdilebilir
                ? `<button type="button" class="btn-cancel" onclick="rezervasyonIptalEt(${rez.id})">Rezervasyonu İptal Et</button>`
                : ''
            }
          </article>
        `;
      })
      .join('');
  } catch (error) {
    console.error('Rezervasyon listeleme hatası:', error);
    listeAlani.innerHTML = `<p class="placeholder-text error-text">Hata: ${metinTemizle(error.message)}</p>`;
  }
}

async function rezervasyonIptalEt(rezervasyonId) {
  const onay = window.confirm('Bu rezervasyonu iptal etmek istediğinize emin misiniz?');
  if (!onay) return;

  const token = tokenGetir();
  if (!token) {
    modalAc('login');
    return;
  }

  try {
    const yanit = await fetch(`/api/rezervasyonlar/${rezervasyonId}/iptal`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` }
    });
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      alert(sonuc.mesaj || 'Rezervasyon iptal edilemedi.');
      return;
    }

    rezervasyonlarimiYukle();
    if (adminMi()) {
      adminRezervasyonlariniYukle();
    }
  } catch (error) {
    alert('Sunucuya bağlanılamadı.');
  }
}

// --- Yönetim (Admin) Paneli İşlemleri ---
function adminVerileriniYukle() {
  if (!adminMi()) return;
  adminRezervasyonlariniYukle();
  adminCihazlariniYukle();
}

async function adminRezervasyonlariniYukle() {
  if (!adminMi()) return;

  const listeAlani = document.getElementById('admin-rezervasyon-listesi');
  const seciliDurum = document.getElementById('admin-rez-durum-filtre').value;
  listeAlani.innerHTML = '<p class="placeholder-text">Rezervasyon talepleri yükleniyor...</p>';

  try {
    const url = seciliDurum
      ? `/api/rezervasyonlar?durum=${encodeURIComponent(seciliDurum)}`
      : '/api/rezervasyonlar';

    const yanit = await fetch(url, {
      headers: { Authorization: `Bearer ${tokenGetir()}` }
    });
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      throw new Error(sonuc.mesaj || 'Rezervasyon talepleri alınamadı.');
    }

    if (sonuc.veriler.length === 0) {
      listeAlani.innerHTML = '<p class="placeholder-text">Seçili filtreye uygun rezervasyon talebi bulunamadı.</p>';
      return;
    }

    listeAlani.innerHTML = sonuc.veriler
      .map((rez) => {
        const durum = rezervasyonDurumBilgisiGetir(rez.durum);

        let aksiyonButonlari = '';
        if (rez.durum === 'beklemede') {
          aksiyonButonlari = `
            <div class="admin-actions">
              <button type="button" class="btn-approve" onclick="adminRezervasyonDurumGuncelle(${rez.id}, 'onaylandi')">Onayla</button>
              <button type="button" class="btn-cancel" onclick="adminRezervasyonDurumGuncelle(${rez.id}, 'iptal')">Reddet</button>
            </div>
          `;
        } else if (rez.durum === 'onaylandi') {
          aksiyonButonlari = `
            <div class="admin-actions">
              <button type="button" class="btn-complete" onclick="adminRezervasyonDurumGuncelle(${rez.id}, 'tamamlandi')">Tamamlandı</button>
              <button type="button" class="btn-cancel" onclick="adminRezervasyonDurumGuncelle(${rez.id}, 'iptal')">İptal Et</button>
            </div>
          `;
        }

        return `
          <article class="cihaz-card">
            <div class="card-header">
              <h4>${metinTemizle(rez.cihaz_adi)}</h4>
              <span class="badge ${durum.sinif}">${durum.etiket}</span>
            </div>

            <p class="card-model">
              <strong>Araştırmacı:</strong> ${metinTemizle(rez.arastirmaci_adi)} (${metinTemizle(rez.arastirmaci_email)})
              ${rez.arastirmaci_bolum ? `• ${metinTemizle(rez.arastirmaci_bolum)}` : ''}
            </p>

            <div class="rez-time-box">
              <span><strong>Laboratuvar:</strong> ${metinTemizle(rez.laboratuvar_adi)}</span>
              <span><strong>Başlangıç:</strong> ${tarihSaatFormatla(rez.baslangic_zamani)}</span>
              <span><strong>Bitiş:</strong> ${tarihSaatFormatla(rez.bitis_zamani)}</span>
            </div>

            ${rez.amac ? `<p class="card-desc"><strong>Amaç:</strong> ${metinTemizle(rez.amac)}</p>` : ''}
            ${aksiyonButonlari}
          </article>
        `;
      })
      .join('');
  } catch (error) {
    console.error('Admin rezervasyon listeleme hatası:', error);
    listeAlani.innerHTML = `<p class="placeholder-text error-text">Hata: ${metinTemizle(error.message)}</p>`;
  }
}

async function adminRezervasyonDurumGuncelle(rezervasyonId, yeniDurum) {
  try {
    const yanit = await fetch(`/api/rezervasyonlar/${rezervasyonId}/durum`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenGetir()}`
      },
      body: JSON.stringify({ durum: yeniDurum })
    });
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      alert(sonuc.mesaj || 'Rezervasyon durumu güncellenemedi.');
      return;
    }

    adminRezervasyonlariniYukle();
    rezervasyonlarimiYukle();
  } catch (error) {
    alert('Sunucuya bağlanılamadı.');
  }
}

async function adminCihazlariniYukle() {
  if (!adminMi()) return;

  const listeAlani = document.getElementById('admin-cihaz-listesi');
  listeAlani.innerHTML = '<p class="placeholder-text">Cihazlar yükleniyor...</p>';

  try {
    // sayfa/limit gönderilmediği için tüm cihazlar döner
    const yanit = await fetch('/api/cihazlar');
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      throw new Error(sonuc.mesaj || 'Cihazlar alınamadı.');
    }

    if (sonuc.veriler.length === 0) {
      listeAlani.innerHTML = '<p class="placeholder-text">Sistemde henüz kayıtlı cihaz bulunmuyor.</p>';
      return;
    }

    listeAlani.innerHTML = sonuc.veriler
      .map((cihaz) => {
        const durum = durumBilgisiGetir(cihaz.durum);

        return `
          <article class="cihaz-card">
            <div class="card-header">
              <h4>${metinTemizle(cihaz.ad)}</h4>
              <span class="badge ${durum.sinif}">${durum.etiket}</span>
            </div>

            <p class="card-model">
              <strong>Model:</strong> ${metinTemizle(cihaz.model || '-')} • <strong>Seri No:</strong> ${metinTemizle(cihaz.seri_no || '-')}
            </p>
            <p class="card-desc"><strong>Laboratuvar:</strong> ${metinTemizle(cihaz.laboratuvar_adi || '-')}</p>

            <div class="status-select-row">
              <label for="admin-cihaz-durum-${cihaz.id}">Cihaz Durumu:</label>
              <select
                id="admin-cihaz-durum-${cihaz.id}"
                onchange="adminCihazDurumGuncelle(${cihaz.id}, this.value)"
              >
                <option value="musait" ${cihaz.durum === 'musait' ? 'selected' : ''}>Müsait</option>
                <option value="bakimda" ${cihaz.durum === 'bakimda' ? 'selected' : ''}>Bakımda</option>
                <option value="arizali" ${cihaz.durum === 'arizali' ? 'selected' : ''}>Arızalı</option>
              </select>
            </div>

            <div class="admin-actions">
              <button type="button" class="btn-nav-outline" style="flex: 1;" onclick="cihazFormModalAc(${cihaz.id})">Düzenle</button>
              <button
                type="button"
                class="btn-cancel"
                style="flex: 1;"
                data-sil-id="${cihaz.id}"
                data-sil-ad="${attrTemizle(cihaz.ad)}"
                onclick="cihazSil(Number(this.dataset.silId), this.dataset.silAd)"
              >
                Sil
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  } catch (error) {
    console.error('Admin cihaz listeleme hatası:', error);
    listeAlani.innerHTML = `<p class="placeholder-text error-text">Hata: ${metinTemizle(error.message)}</p>`;
  }
}

async function adminCihazDurumGuncelle(cihazId, yeniDurum) {
  try {
    const yanit = await fetch(`/api/cihazlar/${cihazId}/durum`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenGetir()}`
      },
      body: JSON.stringify({ durum: yeniDurum })
    });
    const sonuc = await yanit.json();

    if (yanit.status === 401) {
      cikisYap();
      modalAc('login');
      mesajGoster(sonuc.mesaj || 'Oturum süreniz doldu, tekrar giriş yapın.', 'error');
      return;
    }

    if (!yanit.ok || !sonuc.basarili) {
      alert(sonuc.mesaj || 'Cihaz durumu güncellenemedi.');
      adminCihazlariniYukle();
      return;
    }

    adminCihazlariniYukle();
    cihazlariYukle(aktifSayfa);
  } catch (error) {
    alert('Sunucuya bağlanılamadı.');
  }
}

// --- Admin Cihaz Ekle / Düzenle / Sil (POST, PUT, DELETE 204) ---
function cihazFormHataGoster(metin, tip = 'error') {
  const kutu = document.getElementById('cihaz-form-hata');
  if (!kutu) return;
  kutu.textContent = metin;
  kutu.className = `auth-alert ${tip}`;
}

function cihazFormHataGizle() {
  const kutu = document.getElementById('cihaz-form-hata');
  if (!kutu) return;
  kutu.className = 'auth-alert hidden';
  kutu.textContent = '';
}

async function cihazFormModalAc(cihazId = null) {
  if (!adminMi()) {
    modalAc('login');
    mesajGoster('Cihaz yönetimi için admin girişi yapmalısınız.', 'error');
    return;
  }

  const modal = document.getElementById('cihaz-form-modal');
  const baslik = document.getElementById('cihaz-form-baslik');
  const labSelect = document.getElementById('cihaz-form-lab');
  if (!modal || !baslik || !labSelect) return;

  cihazFormHataGizle();
  document.getElementById('cihaz-form').reset();
  document.getElementById('cihaz-form-id').value = cihazId || '';
  baslik.textContent = cihazId ? 'Cihaz Düzenle' : 'Yeni Cihaz Ekle';
  modal.classList.remove('hidden');

  try {
    const labYanit = await fetch('/api/laboratuvarlar');
    const labSonuc = await labYanit.json();
    if (!labYanit.ok || !labSonuc.basarili) {
      throw new Error(labSonuc.mesaj || 'Laboratuvar listesi alınamadı.');
    }

    const lablar = labSonuc.veriler || [];
    if (lablar.length === 0) {
      cihazFormHataGoster('Önce en az bir laboratuvar tanımlanmış olmalıdır.');
      labSelect.innerHTML = '';
      return;
    }

    labSelect.innerHTML = lablar
      .map((l) => `<option value="${l.id}">${metinTemizle(l.ad)} (${metinTemizle(l.konum)})</option>`)
      .join('');

    if (cihazId) {
      const yanit = await fetch(`/api/cihazlar/${cihazId}`);
      const sonuc = await yanit.json();
      if (!yanit.ok || !sonuc.basarili) {
        throw new Error(sonuc.mesaj || 'Cihaz bilgileri getirilemedi.');
      }

      const cihaz = sonuc.cihaz;
      document.getElementById('cihaz-form-ad').value = cihaz.ad || '';
      document.getElementById('cihaz-form-model').value = cihaz.model || '';
      document.getElementById('cihaz-form-seri').value = cihaz.seri_no || '';
      document.getElementById('cihaz-form-lab').value = String(cihaz.laboratuvar_id);
      document.getElementById('cihaz-form-durum').value = cihaz.durum || 'musait';
      document.getElementById('cihaz-form-aciklama').value = cihaz.aciklama || '';
    }
  } catch (error) {
    console.error('Cihaz formu hazırlama hatası:', error);
    cihazFormHataGoster(error.message || 'Form verileri yüklenirken hata oluştu.');
  }
}

async function cihazFormGonder(e) {
  e.preventDefault();
  cihazFormHataGizle();

  const token = tokenGetir();
  if (!token || !adminMi()) {
    yeniModalKapat('cihaz-form-modal');
    modalAc('login');
    mesajGoster('Bu işlem için admin oturumu gereklidir.', 'error');
    return;
  }

  const cihazId = document.getElementById('cihaz-form-id').value;
  const govde = {
    ad: document.getElementById('cihaz-form-ad').value.trim(),
    model: document.getElementById('cihaz-form-model').value.trim(),
    seri_no: document.getElementById('cihaz-form-seri').value.trim(),
    laboratuvar_id: Number(document.getElementById('cihaz-form-lab').value),
    durum: document.getElementById('cihaz-form-durum').value,
    aciklama: document.getElementById('cihaz-form-aciklama').value.trim()
  };

  const kaydetBtn = document.getElementById('cihaz-form-kaydet');
  kaydetBtn.disabled = true;
  kaydetBtn.textContent = 'Kaydediliyor...';

  try {
    const url = cihazId ? `/api/cihazlar/${cihazId}` : '/api/cihazlar';
    const metot = cihazId ? 'PUT' : 'POST';

    const yanit = await fetch(url, {
      method: metot,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(govde)
    });
    const sonuc = await yanit.json();

    if (yanit.status === 401) {
      cikisYap();
      yeniModalKapat('cihaz-form-modal');
      modalAc('login');
      mesajGoster(sonuc.mesaj || 'Oturum süreniz doldu, tekrar giriş yapın.', 'error');
      return;
    }

    if (!yanit.ok || !sonuc.basarili) {
      cihazFormHataGoster(sonuc.mesaj || 'Cihaz kaydedilemedi.');
      return;
    }

    yeniModalKapat('cihaz-form-modal');
    await Promise.all([
      adminCihazlariniYukle(),
      cihazlariYukle(aktifSayfa),
      laboratuvarlariYukle()
    ]);
  } catch (error) {
    console.error('Cihaz kaydetme hatası:', error);
    cihazFormHataGoster('Sunucuya bağlanılamadı.');
  } finally {
    kaydetBtn.disabled = false;
    kaydetBtn.textContent = 'Kaydet';
  }
}

async function cihazSil(cihazId, cihazAdi) {
  if (!adminMi()) return;
  const onay = window.confirm(`"${cihazAdi}" cihazını kalıcı olarak silmek istediğinize emin misiniz?`);
  if (!onay) return;

  try {
    const yanit = await fetch(`/api/cihazlar/${cihazId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenGetir()}` }
    });

    if (yanit.status === 204) {
      await Promise.all([
        adminCihazlariniYukle(),
        cihazlariYukle(aktifSayfa),
        laboratuvarlariYukle(),
        adminRezervasyonlariniYukle(),
        rezervasyonlarimiYukle()
      ]);
      return;
    }

    const sonuc = await yanit.json().catch(() => ({}));

    if (yanit.status === 401) {
      cikisYap();
      modalAc('login');
      mesajGoster(sonuc.mesaj || 'Oturum süreniz doldu, tekrar giriş yapın.', 'error');
      return;
    }

    alert(sonuc.mesaj || 'Cihaz silinemedi.');
  } catch (error) {
    console.error('Cihaz silme hatası:', error);
    alert('Sunucuya bağlanılamadı.');
  }
}

// --- Laboratuvar ve Cihaz Listeleme / Arama / Filtreleme / Sayfalama ---
function durumBilgisiGetir(durum) {
  switch (durum) {
    case 'musait':
      return { etiket: 'Müsait', sinif: 'badge-musait', rezerveEdilebilir: true };
    case 'bakimda':
      return { etiket: 'Bakımda', sinif: 'badge-bakimda', rezerveEdilebilir: false };
    case 'arizali':
      return { etiket: 'Arızalı', sinif: 'badge-arizali', rezerveEdilebilir: false };
    default:
      return { etiket: durum || 'Bilinmiyor', sinif: 'badge-bakimda', rezerveEdilebilir: false };
  }
}

async function laboratuvarlariYukle() {
  const filtreSelect = document.getElementById('laboratuvar-filtre');
  const labListeAlani = document.getElementById('laboratuvar-listesi');
  const seciliDeger = filtreSelect.value;

  try {
    const yanit = await fetch('/api/laboratuvarlar');
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      throw new Error(sonuc.mesaj || 'Laboratuvar verileri alınamadı.');
    }

    filtreSelect.innerHTML = '<option value="">Tüm Laboratuvarlar</option>';
    sonuc.veriler.forEach((lab) => {
      const option = document.createElement('option');
      option.value = lab.id;
      option.textContent = `${lab.ad} (${lab.cihaz_sayisi} cihaz)`;
      filtreSelect.appendChild(option);
    });
    if (seciliDeger) filtreSelect.value = seciliDeger;

    labListeAlani.innerHTML = sonuc.veriler
      .map(
        (lab) => `
          <article class="cihaz-card">
            <div class="card-header">
              <h4>${metinTemizle(lab.ad)}</h4>
              <span class="badge badge-musait">${lab.cihaz_sayisi} Cihaz</span>
            </div>
            <p class="card-model"><strong>Konum:</strong> ${metinTemizle(lab.konum)} • <strong>Kapasite:</strong> ${lab.kapasite} kişi</p>
            <p class="card-desc">${metinTemizle(lab.aciklama)}</p>
            <button class="btn-rezerve btn-secondary" onclick="laboratuvaraGoreFiltrele(${lab.id})">
              Bu Laboratuvarın Cihazlarını Göster
            </button>
          </article>
        `
      )
      .join('');
  } catch (error) {
    console.error('Laboratuvar yükleme hatası:', error);
    labListeAlani.innerHTML = `<p class="placeholder-text error-text">Hata: ${metinTemizle(error.message)}</p>`;
  }
}

function laboratuvaraGoreFiltrele(labId) {
  const filtreSelect = document.getElementById('laboratuvar-filtre');
  filtreSelect.value = String(labId);
  aktifSayfa = 1;
  cihazlariYukle(1);
  document.getElementById('cihazlar').scrollIntoView({ behavior: 'smooth' });
}

function filtreleriSifirla() {
  document.getElementById('cihaz-arama').value = '';
  document.getElementById('durum-filtre').value = '';
  document.getElementById('laboratuvar-filtre').value = '';
  aktifSayfa = 1;
  cihazlariYukle(1);
}

function sayfalamaCiz(sayfa, toplamSayfa, toplamKayit) {
  const alan = document.getElementById('sayfalama-alani');
  if (!alan) return;

  if (toplamKayit === 0 || toplamSayfa <= 1) {
    alan.innerHTML = '';
    return;
  }

  let html = `<button type="button" class="lr-page-btn" data-sayfa="${sayfa - 1}" ${sayfa <= 1 ? 'disabled' : ''}>Önceki</button>`;

  for (let i = 1; i <= toplamSayfa; i++) {
    html += `<button type="button" class="lr-page-btn ${i === sayfa ? 'aktif' : ''}" data-sayfa="${i}">${i}</button>`;
  }

  html += `<button type="button" class="lr-page-btn" data-sayfa="${sayfa + 1}" ${sayfa >= toplamSayfa ? 'disabled' : ''}>Sonraki</button>`;
  html += `<span class="lr-page-info">Toplam ${toplamKayit} cihaz</span>`;

  alan.innerHTML = html;
  alan.querySelectorAll('[data-sayfa]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hedef = Number(btn.dataset.sayfa);
      if (hedef >= 1 && hedef <= toplamSayfa && hedef !== sayfa) {
        aktifSayfa = hedef;
        cihazlariYukle(hedef);
        document.getElementById('cihazlar').scrollIntoView({ behavior: 'smooth' });
      }
    });
  });
}

function cihazListesiniCiz(cihazlar, sayfa, toplamSayfa, toplamKayit) {
  const listeAlani = document.getElementById('cihaz-listesi');
  const sayacAlani = document.getElementById('cihaz-sayac');
  const temizleBtn = document.getElementById('filtre-temizle-btn');

  const aramaMetni = document.getElementById('cihaz-arama').value.trim();
  const seciliDurum = document.getElementById('durum-filtre').value;
  const seciliLab = document.getElementById('laboratuvar-filtre').value;

  if (aramaMetni || seciliDurum || seciliLab) {
    temizleBtn.classList.remove('hidden');
  } else {
    temizleBtn.classList.add('hidden');
  }

  if (toplamKayit === 0) {
    sayacAlani.textContent = '0 cihaz bulundu';
    listeAlani.innerHTML = `
      <div class="login-prompt-box">
        <p class="muted-text">Arama ve filtre kriterlerinize uygun cihaz bulunamadı.</p>
        <button type="button" class="btn-clear-filter" onclick="filtreleriSifirla()">Filtreleri Sıfırla</button>
      </div>
    `;
    sayfalamaCiz(1, 1, 0);
    return;
  }

  if (toplamSayfa > 1) {
    sayacAlani.textContent = `Sayfa ${sayfa} / ${toplamSayfa} • Toplam ${toplamKayit} cihaz`;
  } else {
    sayacAlani.textContent = `Toplam ${toplamKayit} cihaz gösteriliyor`;
  }

  listeAlani.innerHTML = cihazlar
    .map((cihaz) => {
      const durum = durumBilgisiGetir(cihaz.durum);

      return `
        <article class="cihaz-card">
          <div class="card-header">
            <h4>${metinTemizle(cihaz.ad)}</h4>
            <span class="badge ${durum.sinif}">${durum.etiket}</span>
          </div>

          <p class="card-model"><strong>Model:</strong> ${metinTemizle(cihaz.model || '-')} • <strong>Seri No:</strong> ${metinTemizle(cihaz.seri_no || '-')}</p>
          <p class="card-desc">${metinTemizle(cihaz.aciklama || 'Açıklama girilmemiş.')}</p>

          <div class="card-lab">
            <span><strong>Laboratuvar:</strong> ${metinTemizle(cihaz.laboratuvar_adi || '-')}</span>
            <small>${metinTemizle(cihaz.laboratuvar_konumu || '-')}</small>
          </div>

          <div class="admin-actions" style="margin-top: auto;">
            <button
              type="button"
              class="btn-nav-outline"
              style="flex: 1;"
              onclick="cihazDetayAc(${cihaz.id})"
            >
              Detaylar
            </button>
            <button
              type="button"
              class="btn-rezerve"
              style="flex: 1; width: auto;"
              onclick="rezervasyonModalAc(${cihaz.id})"
              ${durum.rezerveEdilebilir ? '' : 'disabled'}
            >
              ${durum.rezerveEdilebilir ? 'Rezervasyon Yap' : 'Şu An Kullanılamaz'}
            </button>
          </div>
        </article>
      `;
    })
    .join('');

  sayfalamaCiz(sayfa, toplamSayfa, toplamKayit);
}

async function cihazlariYukle(sayfa = aktifSayfa) {
  const listeAlani = document.getElementById('cihaz-listesi');
  listeAlani.innerHTML = '<p class="placeholder-text">Cihazlar yükleniyor...</p>';

  const aramaMetni = document.getElementById('cihaz-arama').value.trim();
  const seciliDurum = document.getElementById('durum-filtre').value;
  const seciliLab = document.getElementById('laboratuvar-filtre').value;

  const params = new URLSearchParams({
    sayfa: String(sayfa),
    limit: String(SAYFA_LIMITI)
  });

  if (seciliLab) params.set('laboratuvar_id', seciliLab);
  if (seciliDurum) params.set('durum', seciliDurum);
  if (aramaMetni) params.set('arama', aramaMetni);

  try {
    const yanit = await fetch(`/api/cihazlar?${params.toString()}`);
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      throw new Error(sonuc.mesaj || 'Cihaz verileri alınamadı.');
    }

    const toplamSayfa = Number(sonuc.toplam_sayfa || 1);
    const toplamKayit = Number(sonuc.toplam ?? sonuc.veriler.length);
    const mevcutSayfa = Number(sonuc.sayfa || sayfa);

    // Örn: 2. sayfadaki son cihaz silindiyse otomatik bir önceki sayfaya dön
    if (toplamKayit > 0 && mevcutSayfa > toplamSayfa) {
      aktifSayfa = toplamSayfa;
      await cihazlariYukle(toplamSayfa);
      return;
    }

    aktifSayfa = mevcutSayfa;
    yuklenenCihazlar = sonuc.veriler;
    cihazListesiniCiz(sonuc.veriler, mevcutSayfa, toplamSayfa, toplamKayit);
  } catch (error) {
    console.error('Cihaz yükleme hatası:', error);
    listeAlani.innerHTML = `<p class="placeholder-text error-text">Hata: ${metinTemizle(error.message)}</p>`;
  }
}
