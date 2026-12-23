# LabRezerv — Laboratuvar Cihaz Rezervasyon Sistemi
**Öğrenci:** 1230606068 — Eren Karaağaç  
**Ders:** BMB315 Bireysel Dönem Projesi

**BMB315 Dönem Projesi** kapsamında geliştirilen **LabRezerv**, üniversite laboratuvarlarındaki cihazların müsaitlik durumunu takip etmeyi, zaman çakışması olmadan rezervasyon oluşturmayı ve yönetici onay süreçlerini yönetmeyi sağlayan tam yığın (full-stack) bir web uygulamasıdır.

---

## Özellikler

- **Araştırmacı Kimlik Doğrulama:** `bcryptjs` ile şifre hash'leme ve `jsonwebtoken` (JWT) tabanlı oturum yönetimi.
- **Cihaz ve Laboratuvar Listeleme:** Laboratuvara, cihaz durumuna (`Müsait`, `Bakımda`, `Arızalı`) ve anahtar kelimeye (cihaz adı, model, seri no) göre anlık arama ve filtreleme.
- **Çakışma Kontrollü Rezervasyon:** Aynı cihaz ve kesişen zaman aralıkları (`beklemede` veya `onaylandi` kayıtlar) için veritabanı seviyesinde çakışma engelleme (`HTTP 409 Conflict`).
- **Kişisel Rezervasyon Takibi:** Araştırmacıların kendi rezervasyon taleplerini görüntülemesi ve aktif rezervasyonlarını iptal edebilmesi.
- **Rol Tabanlı Yönetim (Admin) Paneli:** Yalnızca `admin` rolüne sahip kullanıcıların erişebildiği, bekleyen rezervasyonları onaylama/reddetme/tamamlama ve cihaz durumlarını güncelleme arayüzü.

---

## Teknoloji Yığını

| Katman | Kullanılan Teknolojiler |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+, Fetch API, `localStorage`) |
| **Backend** | Node.js, Express.js |
| **Veritabanı** | MySQL / MariaDB (`mysql2/promise` bağlantı havuzu) |
| **Güvenlik & Kimlik Doğrulama** | `bcryptjs`, `jsonwebtoken` (JWT), Rol Tabanlı Middleware (`tokenDogrula`, `adminKontrol`) |
| **Geliştirme Araçları** | `dotenv`, `nodemon`, XAMPP / phpMyAdmin, Git & GitHub |

---

## Proje Klasör Yapısı

```text
lab-cihaz-rezervasyon/
├── database/
│   └── schema.sql               # Veritabanı ve tablo oluşturma SQL betiği
├── public/
│   ├── css/
│   │   └── style.css            # Uygulama, kart, modal ve admin paneli stilleri
│   ├── js/
│   │   └── app.js               # Ön yüz API istekleri, filtreleme ve oturum yönetimi
│   └── index.html               # Ana kullanıcı arayüzü
├── src/
│   ├── config/
│   │   └── db.js                # MySQL bağlantı havuzu (Pool) yapılandırması
│   ├── middleware/
│   │   └── authMiddleware.js    # JWT doğrulama ve admin yetki kontrolü
│   └── routes/
│       ├── authRoutes.js        # Kayıt, giriş ve profil rotaları
│       ├── cihazRoutes.js       # Cihaz listeleme ve admin durum güncelleme rotaları
│       ├── laboratuvarRoutes.js # Laboratuvar listeleme rotaları
│       └── rezervasyonRoutes.js # Rezervasyon oluşturma, listeleme, iptal ve admin onay rotaları
├── .env                         # Ortam değişkenleri (Git'e dahil edilmez)
├── .gitignore                   # Git tarafından yok sayılan dosya ve klasörler
├── package.json                 # Proje bağımlılıkları ve betikler
├── README.md                    # Proje dokümantasyonu
└── server.js                    # Express sunucu giriş noktası
```

---

## Kurulum ve Çalıştırma Adımları

### 1. Gereksinimler
- **Node.js** (v18 veya üzeri)
- **MySQL** veya **XAMPP** (Apache + MySQL)

### 2. Depoyu Klonlama ve Bağımlılıkları Yükleme
```bash
git clone [https://github.com/KULLANICI_ADIN/REPO_ADIN.git](https://github.com/KULLANICI_ADIN/REPO_ADIN.git)
cd REPO_ADIN
npm install
```

### 3. Veritabanını Oluşturma
1. XAMPP Control Panel üzerinden **MySQL** servisini başlatın.
2. Tarayıcıda `http://localhost/phpmyadmin` adresini açın.
3. **SQL** sekmesine girerek `database/schema.sql` dosyasının içeriğini çalıştırın ve `lab_rezervasyon` veritabanı ile tabloların oluştuğunu doğrulayın.
4. *(İsteğe bağlı)* Test için kayıtlı bir araştırmacı hesabına yönetici yetkisi vermek için şu SQL sorgusunu çalıştırabilirsiniz:
   ```sql
   UPDATE arastirmacilar SET rol = 'admin' WHERE email = 'ahmet@uni.edu.tr';
   ```

### 4. Ortam Değişkenlerini (`.env`) Yapılandırma
Proje ana dizininde `.env` adında bir dosya oluşturun ve kendi yerel bilgilerinize göre düzenleyin:

```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=lab_rezervasyon
JWT_SECRET=bmb315_lab_rezervasyon_gizli_anahtar_2026
```

### 5. Sunucuyu Başlatma
Geliştirme modunda (`nodemon` ile) başlatmak için:
```bash
npm run dev
```
Normal modda başlatmak için:
```bash
npm start
```
Sunucu başlatıldıktan sonra tarayıcıdan **`http://localhost:3000`** adresine giderek uygulamayı kullanabilirsiniz.

---

## Veritabanı Şeması (`lab_rezervasyon`)

Sistem 4 temel ilişkisel tablo üzerine kuruludur:

1. **`arastirmacilar`**: Sisteme kayıtlı araştırmacı ve yöneticileri tutar.
   - `id` (INT, PK, Auto Increment)
   - `ad_soyad` (VARCHAR(100), NOT NULL)
   - `email` (VARCHAR(150), NOT NULL, UNIQUE)
   - `sifre_hash` (VARCHAR(255), NOT NULL)
   - `rol` (ENUM: `'admin'`, `'arastirmaci'`, Varsayılan: `'arastirmaci'`)
   - `bolum` (VARCHAR(100))
   - `olusturma_tarihi` (TIMESTAMP)

2. **`laboratuvarlar`**: Üniversite bünyesindeki laboratuvar birimlerini tutar.
   - `id` (INT, PK, Auto Increment)
   - `ad` (VARCHAR(100), NOT NULL)
   - `konum` (VARCHAR(150), NOT NULL)
   - `kapasite` (INT, Varsayılan: `10`)
   - `aciklama` (TEXT)
   - `olusturma_tarihi` (TIMESTAMP)

3. **`cihazlar`**: Laboratuvarlara bağlı cihaz envanterini ve güncel çalışma durumunu tutar.
   - `id` (INT, PK, Auto Increment)
   - `ad` (VARCHAR(120), NOT NULL)
   - `model` (VARCHAR(100))
   - `seri_no` (VARCHAR(100), UNIQUE)
   - `durum` (ENUM: `'musait'`, `'bakimda'`, `'arizali'`, Varsayılan: `'musait'`)
   - `laboratuvar_id` (INT, FK -> `laboratuvarlar.id`, `ON DELETE CASCADE`)
   - `aciklama` (TEXT)
   - `olusturma_tarihi` (TIMESTAMP)

4. **`rezervasyonlar`**: Araştırmacıların cihaz kullanım taleplerini ve zaman aralıklarını tutar.
   - `id` (INT, PK, Auto Increment)
   - `arastirmaci_id` (INT, FK -> `arastirmacilar.id`, `ON DELETE CASCADE`)
   - `cihaz_id` (INT, FK -> `cihazlar.id`, `ON DELETE CASCADE`)
   - `baslangic_zamani` (DATETIME, NOT NULL)
   - `bitis_zamani` (DATETIME, NOT NULL)
   - `amac` (VARCHAR(255))
   - `durum` (ENUM: `'beklemede'`, `'onaylandi'`, `'iptal'`, `'tamamlandi'`, Varsayılan: `'beklemede'`)
   - `olusturma_tarihi` (TIMESTAMP)

---

## API Uç Noktaları (Endpoints)

Korumalı uç noktalarda HTTP istek başlığına `Authorization: Bearer <JWT_TOKEN>` eklenmelidir.

### Sistem & Veritabanı
| Metot | Uç Nokta | Yetki | Açıklama |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/db-test` | Herkese Açık | MySQL bağlantısını ve tablo listesini doğrular. |

### Kimlik Doğrulama (`/api/auth`)
| Metot | Uç Nokta | Yetki | Gövde (Body) / Açıklama |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Herkese Açık | `{ ad_soyad, email, sifre, bolum }` ile yeni araştırmacı kaydı oluşturur. |
| `POST` | `/api/auth/login` | Herkese Açık | `{ email, sifre }` ile giriş yapar ve 24 saat geçerli JWT token döndürür. |
| `GET` | `/api/auth/me` | Token | Giriş yapmış kullanıcının güncel profil ve rol bilgilerini döndürür. |

### Laboratuvarlar ve Cihazlar
| Metot | Uç Nokta | Yetki | Açıklama |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/laboratuvarlar` | Herkese Açık | Tüm laboratuvarları ve her laboratuvardaki cihaz sayısını listeler. |
| `GET` | `/api/cihazlar` | Herkese Açık | Tüm cihazları listeler. İsteğe bağlı `?laboratuvar_id=1` parametresi alır. |
| `PATCH` | `/api/cihazlar/:id/durum` | Admin | `{ durum }` (`musait`, `bakimda`, `arizali`) bilgisiyle cihaz durumunu günceller. |

### Rezervasyonlar (`/api/rezervasyonlar`)
| Metot | Uç Nokta | Yetki | Gövde (Body) / Açıklama |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/rezervasyonlar` | Token | `{ cihaz_id, baslangic_zamani, bitis_zamani, amac }` ile çakışma kontrollü rezervasyon oluşturur. |
| `GET` | `/api/rezervasyonlar/benim` | Token | Giriş yapmış araştırmacının kendi rezervasyonlarını listeler. |
| `PATCH` | `/api/rezervasyonlar/:id/iptal` | Token | Kullanıcının kendi aktif rezervasyonunu `iptal` durumuna çeker. |
| `GET` | `/api/rezervasyonlar` | Admin | Sistemdeki tüm rezervasyonları listeler (`?durum=beklemede` filtresi destekler). |
| `PATCH` | `/api/rezervasyonlar/:id/durum` | Admin | `{ durum }` (`beklemede`, `onaylandi`, `iptal`, `tamamlandi`) ile talebi günceller. |

---

## Çakışma Kontrolü Mantığı

Yeni bir rezervasyon oluşturulduğunda sistem aynı `cihaz_id` için durumu `'beklemede'` veya `'onaylandi'` olan kayıtları tarar ve aşağıdaki zaman kesişimi koşulunu kontrol eder:

$$\text{MevcutBaşlangıç} < \text{YeniBitiş} \quad \land \quad \text{MevcutBitiş} > \text{YeniBaşlangıç}$$

Kesişim tespit edilirse istek **`409 Conflict`** durum kodu ile reddedilir; rezervasyon iptal edildiğinde ise ilgili zaman aralığı diğer araştırmacılar için otomatik olarak yeniden müsait hale gelir.
## Ekran Görüntüleri

### Ana Sayfa ve Cihaz Listesi
![Ana Sayfa ve Cihaz Listesi](screenshots/ana-sayfa.png)

### Giriş Ekranı
![Giriş Ekranı](screenshots/giris.png)

### Kayıt Ekranı
![Kayıt Ekranı](screenshots/kayit.png)

### Laboratuvar Menüsü
![Laboratuvar Menüsü](screenshots/laboratuvar-menusu.png)

### Rezervasyon Ekranı
![Rezervasyon Ekranı](screenshots/rezervasyon.png)
