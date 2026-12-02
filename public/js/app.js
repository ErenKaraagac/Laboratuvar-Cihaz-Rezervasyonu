document.addEventListener('DOMContentLoaded', () => {
  oturumuKontrolEt();
  laboratuvarlariYukle();
  cihazlariYukle();

  const filtreSelect = document.getElementById('laboratuvar-filtre');
  filtreSelect.addEventListener('change', (e) => {
    cihazlariYukle(e.target.value);
  });

  document.getElementById('login-form').addEventListener('submit', girisFormuGonder);
  document.getElementById('register-form').addEventListener('submit', kayitFormuGonder);

  // Modal arka planına tıklayınca kapat
  document.getElementById('auth-modal').addEventListener('click', (e) => {
    if (e.target.id === 'auth-modal') modalKapat();
  });
});

function metinTemizle(metin) {
  if (!metin) return '';
  const div = document.createElement('div');
  div.textContent = metin;
  return div.innerHTML;
}

// --- Oturum & Token Yönetimi ---
function tokenGetir() {
  return localStorage.getItem('lab_token');
}

function kullaniciGetir() {
  const veri = localStorage.getItem('lab_kullanici');
  return veri ? JSON.parse(veri) : null;
}

function oturumKaydet(token, kullanici) {
  localStorage.setItem('lab_token', token);
  localStorage.setItem('lab_kullanici', JSON.stringify(kullanici));
  navbarGuncelle();
}

function cikisYap() {
  localStorage.removeItem('lab_token');
  localStorage.removeItem('lab_kullanici');
  navbarGuncelle();
}

function navbarGuncelle() {
  const authNav = document.getElementById('auth-nav');
  const kullanici = kullaniciGetir();

  if (kullanici && tokenGetir()) {
    authNav.innerHTML = `
      <span class="user-badge">Merhaba, ${metinTemizle(kullanici.ad_soyad)}</span>
      <button type="button" class="btn-nav-outline" onclick="cikisYap()">Çıkış Yap</button>
    `;
  } else {
    authNav.innerHTML = `
      <button type="button" class="btn-nav-outline" onclick="modalAc('login')">Giriş Yap</button>
      <button type="button" class="btn-nav-solid" onclick="modalAc('register')">Kayıt Ol</button>
    `;
  }
}

async function oturumuKontrolEt() {
  navbarGuncelle();
  const token = tokenGetir();
  if (!token) return;

  try {
    const yanit = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const sonuc = await yanit.json();

    if (yanit.ok && sonuc.basarili) {
      localStorage.setItem('lab_kullanici', JSON.stringify(sonuc.kullanici));
      navbarGuncelle();
    } else {
      cikisYap();
    }
  } catch (error) {
    console.error('Oturum doğrulama hatası:', error);
  }
}

// --- Modal İşlemleri ---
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

// --- Laboratuvar ve Cihaz Listeleme ---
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

  try {
    const yanit = await fetch('/api/laboratuvarlar');
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      throw new Error(sonuc.mesaj || 'Laboratuvar verileri alınamadı.');
    }

    sonuc.veriler.forEach((lab) => {
      const option = document.createElement('option');
      option.value = lab.id;
      option.textContent = `${lab.ad} (${lab.cihaz_sayisi} cihaz)`;
      filtreSelect.appendChild(option);
    });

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
  cihazlariYukle(labId);
  document.getElementById('cihazlar').scrollIntoView({ behavior: 'smooth' });
}

async function cihazlariYukle(laboratuvarId = '') {
  const listeAlani = document.getElementById('cihaz-listesi');
  const sayacAlani = document.getElementById('cihaz-sayac');
  listeAlani.innerHTML = '<p class="placeholder-text">Cihazlar yükleniyor...</p>';

  try {
    const url = laboratuvarId
      ? `/api/cihazlar?laboratuvar_id=${encodeURIComponent(laboratuvarId)}`
      : '/api/cihazlar';

    const yanit = await fetch(url);
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      throw new Error(sonuc.mesaj || 'Cihaz verileri alınamadı.');
    }

    sayacAlani.textContent = `Toplam ${sonuc.toplam} cihaz gösteriliyor`;

    if (sonuc.veriler.length === 0) {
      listeAlani.innerHTML = '<p class="placeholder-text">Seçili laboratuvarda kayıtlı cihaz bulunamadı.</p>';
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

            <p class="card-model"><strong>Model:</strong> ${metinTemizle(cihaz.model)} • <strong>Seri No:</strong> ${metinTemizle(cihaz.seri_no)}</p>
            <p class="card-desc">${metinTemizle(cihaz.aciklama)}</p>

            <div class="card-lab">
              <span><strong>Laboratuvar:</strong> ${metinTemizle(cihaz.laboratuvar_adi)}</span>
              <small>${metinTemizle(cihaz.laboratuvar_konumu)}</small>
            </div>

            <button 
              class="btn-rezerve" 
              data-cihaz-id="${cihaz.id}"
              ${durum.rezerveEdilebilir ? '' : 'disabled'}
            >
              ${durum.rezerveEdilebilir ? 'Rezervasyon Yap' : 'Şu An Kullanılamaz'}
            </button>
          </article>
        `;
      })
      .join('');
  } catch (error) {
    console.error('Cihaz yükleme hatası:', error);
    listeAlani.innerHTML = `<p class="placeholder-text error-text">Hata: ${metinTemizle(error.message)}</p>`;
  }
}