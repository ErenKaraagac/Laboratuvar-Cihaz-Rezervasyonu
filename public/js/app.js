let yuklenenCihazlar = [];

document.addEventListener('DOMContentLoaded', () => {
  oturumuKontrolEt();
  laboratuvarlariYukle();
  cihazlariYukle();

  const filtreSelect = document.getElementById('laboratuvar-filtre');
  filtreSelect.addEventListener('change', (e) => {
    cihazlariYukle(e.target.value);
  });

  document.getElementById('cihaz-arama').addEventListener('input', () => {
    cihazListesiniFiltreleVeCiz();
  });

  document.getElementById('durum-filtre').addEventListener('change', () => {
    cihazListesiniFiltreleVeCiz();
  });

  document.getElementById('admin-rez-durum-filtre').addEventListener('change', () => {
    adminRezervasyonlariniYukle();
  });

  document.getElementById('login-form').addEventListener('submit', girisFormuGonder);
  document.getElementById('register-form').addEventListener('submit', kayitFormuGonder);
  document.getElementById('rezervasyon-form').addEventListener('submit', rezervasyonFormuGonder);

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
});

function metinTemizle(metin) {
  if (!metin) return '';
  const div = document.createElement('div');
  div.textContent = metin;
  return div.innerHTML;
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

function rezervasyonModalAc(cihazId) {
  if (!tokenGetir()) {
    modalAc('login');
    mesajGoster('Rezervasyon oluşturmak için önce giriş yapmalısınız.', 'error');
    return;
  }

  const cihaz = yuklenenCihazlar.find((c) => c.id === cihazId);
  if (!cihaz) return;

  rezervasyonMesajGizle();
  document.getElementById('rezervasyon-form').reset();
  document.getElementById('rez-cihaz-id').value = cihaz.id;

  document.getElementById('rez-cihaz-bilgi').innerHTML = `
    <strong>${metinTemizle(cihaz.ad)}</strong>
    <small>${metinTemizle(cihaz.model)} • ${metinTemizle(cihaz.laboratuvar_adi)}</small>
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
              <strong>Model:</strong> ${metinTemizle(rez.cihaz_model)} • <strong>Laboratuvar:</strong> ${metinTemizle(rez.laboratuvar_adi)}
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
    const yanit = await fetch('/api/cihazlar');
    const sonuc = await yanit.json();

    if (!yanit.ok || !sonuc.basarili) {
      throw new Error(sonuc.mesaj || 'Cihazlar alınamadı.');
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
              <strong>Model:</strong> ${metinTemizle(cihaz.model)} • <strong>Seri No:</strong> ${metinTemizle(cihaz.seri_no)}
            </p>
            <p class="card-desc"><strong>Laboratuvar:</strong> ${metinTemizle(cihaz.laboratuvar_adi)}</p>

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

    if (!yanit.ok || !sonuc.basarili) {
      alert(sonuc.mesaj || 'Cihaz durumu güncellenemedi.');
      adminCihazlariniYukle();
      return;
    }

    adminCihazlariniYukle();
    const seciliLab = document.getElementById('laboratuvar-filtre').value;
    cihazlariYukle(seciliLab);
  } catch (error) {
    alert('Sunucuya bağlanılamadı.');
  }
}

// --- Laboratuvar ve Cihaz Listeleme / Arama / Filtreleme ---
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

function filtreleriSifirla() {
  const aramaInput = document.getElementById('cihaz-arama');
  const durumSelect = document.getElementById('durum-filtre');
  const labSelect = document.getElementById('laboratuvar-filtre');

  const labDegistiMi = labSelect.value !== '';
  aramaInput.value = '';
  durumSelect.value = '';
  labSelect.value = '';

  if (labDegistiMi) {
    cihazlariYukle('');
  } else {
    cihazListesiniFiltreleVeCiz();
  }
}

function cihazListesiniFiltreleVeCiz() {
  const listeAlani = document.getElementById('cihaz-listesi');
  const sayacAlani = document.getElementById('cihaz-sayac');
  const temizleBtn = document.getElementById('filtre-temizle-btn');

  const aramaMetni = document.getElementById('cihaz-arama').value.trim().toLocaleLowerCase('tr-TR');
  const seciliDurum = document.getElementById('durum-filtre').value;
  const seciliLab = document.getElementById('laboratuvar-filtre').value;

  if (aramaMetni || seciliDurum || seciliLab) {
    temizleBtn.classList.remove('hidden');
  } else {
    temizleBtn.classList.add('hidden');
  }

  const filtrelenenCihazlar = yuklenenCihazlar.filter((cihaz) => {
    const durumUygun = !seciliDurum || cihaz.durum === seciliDurum;

    if (!aramaMetni) return durumUygun;

    const aranacakMetin = [cihaz.ad, cihaz.model, cihaz.seri_no, cihaz.aciklama]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('tr-TR');

    return durumUygun && aranacakMetin.includes(aramaMetni);
  });

  if (filtrelenenCihazlar.length !== yuklenenCihazlar.length) {
    sayacAlani.textContent = `${filtrelenenCihazlar.length} / ${yuklenenCihazlar.length} cihaz gösteriliyor`;
  } else {
    sayacAlani.textContent = `Toplam ${filtrelenenCihazlar.length} cihaz gösteriliyor`;
  }

  if (filtrelenenCihazlar.length === 0) {
    listeAlani.innerHTML = `
      <div class="login-prompt-box">
        <p class="muted-text">Arama ve filtre kriterlerinize uygun cihaz bulunamadı.</p>
        <button type="button" class="btn-clear-filter" onclick="filtreleriSifirla()">Filtreleri Sıfırla</button>
      </div>
    `;
    return;
  }

  listeAlani.innerHTML = filtrelenenCihazlar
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
            type="button"
            class="btn-rezerve" 
            onclick="rezervasyonModalAc(${cihaz.id})"
            ${durum.rezerveEdilebilir ? '' : 'disabled'}
          >
            ${durum.rezerveEdilebilir ? 'Rezervasyon Yap' : 'Şu An Kullanılamaz'}
          </button>
        </article>
      `;
    })
    .join('');
}

async function cihazlariYukle(laboratuvarId = '') {
  const listeAlani = document.getElementById('cihaz-listesi');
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

    yuklenenCihazlar = sonuc.veriler;
    cihazListesiniFiltreleVeCiz();
  } catch (error) {
    console.error('Cihaz yükleme hatası:', error);
    listeAlani.innerHTML = `<p class="placeholder-text error-text">Hata: ${metinTemizle(error.message)}</p>`;
  }
}