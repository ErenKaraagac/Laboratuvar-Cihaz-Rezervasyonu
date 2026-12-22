// ZIP tesliminde .env dosyası olmayacağı için test gizli anahtarını önceden tanımla
process.env.JWT_SECRET = process.env.JWT_SECRET || 'jest_unit_test_secret_2026';

// Gerçek MySQL bağlantısı açılmaması için db modülünü sahtele (mock)
jest.mock('../src/config/db', () => ({
  query: jest.fn()
}));

const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../server');
const db = require('../src/config/db');

describe('LabRezerv REST API Birim Testleri (Mock DB)', () => {
  const testSifre = 'TestSifre123!';
  // Maliyet faktörü 4 unit testin hızlı çalışmasını sağlar
  const testSifreHash = bcrypt.hashSync(testSifre, 4);

  let userToken = '';
  let adminToken = '';

  const baslangic = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  baslangic.setMinutes(0, 0, 0);
  const bitis = new Date(baslangic.getTime() + 2 * 60 * 60 * 1000);

  beforeAll(async () => {
    // JWT payload alanlarının authRoutes.js ile birebir uyuşması için login üzerinden token üret
    db.query.mockResolvedValueOnce([[{
      id: 2,
      ad_soyad: 'Unit Kullanıcı',
      email: 'user@uni.edu.tr',
      bolum: 'Bilgisayar Mühendisliği',
      sifre_hash: testSifreHash,
      rol: 'arastirmaci'
    }]]);

    const userGiris = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@uni.edu.tr', sifre: testSifre });
    userToken = userGiris.body.token;

    db.query.mockResolvedValueOnce([[{
      id: 1,
      ad_soyad: 'Unit Admin',
      email: 'admin@uni.edu.tr',
      bolum: 'Bilgisayar Mühendisliği',
      sifre_hash: testSifreHash,
      rol: 'admin'
    }]]);

    const adminGiris = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@uni.edu.tr', sifre: testSifre });
    adminToken = adminGiris.body.token;
  });

  beforeEach(() => {
    // Her testten önce sahte sorgu geçmişini ve davranışını sıfırla
    db.query.mockReset();
  });

  it('1. POST /api/auth/register -> Yeni araştırmacı kaydı oluşturur (201)', async () => {
    db.query.mockImplementation(async (sql) => {
      const q = sql.toLowerCase();
      if (q.includes('select')) return [[]];
      if (q.includes('insert')) return [{ insertId: 10 }];
      return [[]];
    });

    const res = await request(app)
      .post('/api/auth/register')
      .send({
        ad_soyad: 'Yeni Araştırmacı',
        email: 'yeni@uni.edu.tr',
        bolum: 'Elektrik-Elektronik',
        sifre: testSifre
      });

    expect(res.status).toBe(201);
    expect(res.body.basarili).toBe(true);
    expect(db.query).toHaveBeenCalled();
  });

  it('2. POST /api/auth/login -> Doğru bilgilerle JWT token döndürür (200)', async () => {
    db.query.mockResolvedValueOnce([[{
      id: 2,
      ad_soyad: 'Unit Kullanıcı',
      email: 'user@uni.edu.tr',
      bolum: 'Bilgisayar Mühendisliği',
      sifre_hash: testSifreHash,
      rol: 'arastirmaci'
    }]]);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@uni.edu.tr', sifre: testSifre });

    expect(res.status).toBe(200);
    expect(res.body.basarili).toBe(true);
    expect(typeof res.body.token).toBe('string');
  });

  it('3. POST /api/auth/login -> Yanlış şifrede girişi reddeder (401)', async () => {
    db.query.mockResolvedValueOnce([[{
      id: 2,
      ad_soyad: 'Unit Kullanıcı',
      email: 'user@uni.edu.tr',
      bolum: 'Bilgisayar Mühendisliği',
      sifre_hash: testSifreHash,
      rol: 'arastirmaci'
    }]]);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@uni.edu.tr', sifre: 'YanlisSifre999!' });

    expect(res.status).toBe(401);
    expect(res.body.basarili).toBe(false);
  });

  it('4. GET /api/cihazlar -> Sahte DB yanıtıyla cihaz listesini döndürür (200)', async () => {
    db.query.mockResolvedValueOnce([[{
      id: 1,
      ad: 'Dijital Osiloskop',
      model: 'DS1054Z',
      seri_no: 'OSL-001',
      durum: 'musait',
      aciklama: '4 kanallı osiloskop',
      laboratuvar_id: 1,
      laboratuvar_adi: 'Elektronik Lab',
      laboratuvar_konumu: 'B Blok'
    }]]);

    const res = await request(app).get('/api/cihazlar');

    expect(res.status).toBe(200);
    expect(res.body.basarili).toBe(true);
    expect(res.body.toplam).toBe(1);
    expect(res.body.veriler[0].ad).toBe('Dijital Osiloskop');
  });

  it('5. GET /api/rezervasyonlar/benim -> Token olmadan erişimi reddeder (401)', async () => {
    const res = await request(app).get('/api/rezervasyonlar/benim');

    expect(res.status).toBe(401);
    expect(res.body.basarili).toBe(false);
    expect(db.query).not.toHaveBeenCalled();
  });

  it('6. GET /api/rezervasyonlar -> Normal araştırmacı rolünü engeller (403)', async () => {
    const res = await request(app)
      .get('/api/rezervasyonlar')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
    expect(res.body.basarili).toBe(false);
    expect(db.query).not.toHaveBeenCalled();
  });

  it('7. POST /api/cihazlar -> Admin yetkisiyle yeni cihaz ekler (201)', async () => {
    db.query
      .mockResolvedValueOnce([[{ id: 1 }]])          // Laboratuvar kontrolü
      .mockResolvedValueOnce([{ insertId: 42 }]);     // INSERT sonucu

    const res = await request(app)
      .post('/api/cihazlar')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ad: 'Spektrum Analizörü',
        model: 'SA-300',
        seri_no: 'SA-UNIT-001',
        durum: 'musait',
        laboratuvar_id: 1,
        aciklama: 'Unit test cihazı'
      });

    expect(res.status).toBe(201);
    expect(res.body.basarili).toBe(true);
    expect(res.body.cihaz.id).toBe(42);
  });

  it('8. POST /api/rezervasyonlar -> Çakışmayan rezervasyon oluşturur (201)', async () => {
    db.query.mockImplementation(async (sql) => {
      const q = sql.toLowerCase();
      if (q.includes('from cihazlar')) {
        return [[{ id: 1, ad: 'Dijital Osiloskop', durum: 'musait' }]];
      }
      if (q.includes('from rezervasyonlar')) {
        return [[]];
      }
      if (q.includes('insert into rezervasyonlar')) {
        return [{ insertId: 77 }];
      }
      return [[]];
    });

    const res = await request(app)
      .post('/api/rezervasyonlar')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        cihaz_id: 1,
        baslangic_zamani: baslangic.toISOString(),
        bitis_zamani: bitis.toISOString(),
        amac: 'Unit test rezervasyonu'
      });

    expect(res.status).toBe(201);
    expect(res.body.basarili).toBe(true);
    expect(res.body.rezervasyon.durum).toBe('beklemede');
  });

  it('9. POST /api/rezervasyonlar -> Çakışan zaman aralığını engeller (409)', async () => {
    db.query.mockImplementation(async (sql) => {
      const q = sql.toLowerCase();
      if (q.includes('from cihazlar')) {
        return [[{ id: 1, ad: 'Dijital Osiloskop', durum: 'musait' }]];
      }
      if (q.includes('from rezervasyonlar')) {
        return [[{ id: 99 }]];
      }
      return [[]];
    });

    const res = await request(app)
      .post('/api/rezervasyonlar')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        cihaz_id: 1,
        baslangic_zamani: baslangic.toISOString(),
        bitis_zamani: bitis.toISOString(),
        amac: 'Çakışan rezervasyon denemesi'
      });

    expect(res.status).toBe(409);
    expect(res.body.basarili).toBe(false);
  });

  it('10. DELETE /api/cihazlar/:id -> Geçersiz ID için 400 döndürür', async () => {
    const res = await request(app)
      .delete('/api/cihazlar/abc')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.basarili).toBe(false);
    expect(db.query).not.toHaveBeenCalled();
  });

  it('11. DELETE /api/cihazlar/:id -> Admin yetkisiyle cihazı siler (204)', async () => {
    db.query
      .mockResolvedValueOnce([[{ id: 42 }]])          // Cihaz varlık kontrolü
      .mockResolvedValueOnce([{ affectedRows: 1 }]);  // DELETE sonucu

    const res = await request(app)
      .delete('/api/cihazlar/42')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(204);
    expect(res.text).toBe('');
  });

  it('12. DELETE /api/cihazlar/:id -> Olmayan cihazda 404 döndürür', async () => {
    db.query.mockResolvedValueOnce([[]]);

    const res = await request(app)
      .delete('/api/cihazlar/999')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
    expect(res.body.basarili).toBe(false);
  });
    it('13. GET /api/cihazlar?sayfa=1&limit=2 -> Sayfalanmış liste döndürür (200)', async () => {
    db.query
      .mockResolvedValueOnce([[{ toplam: 5 }]])
      .mockResolvedValueOnce([[
        { id: 1, ad: 'Osiloskop', durum: 'musait' },
        { id: 2, ad: 'Multimetre', durum: 'musait' }
      ]]);

    const res = await request(app).get('/api/cihazlar?sayfa=1&limit=2');

    expect(res.status).toBe(200);
    expect(res.body.toplam).toBe(5);
    expect(res.body.sayfa).toBe(1);
    expect(res.body.limit).toBe(2);
    expect(res.body.toplam_sayfa).toBe(3);
    expect(res.body.veriler).toHaveLength(2);
  });

  it('14. GET /api/cihazlar/:id -> Cihaz detayı ve yaklaşan slotları döndürür (200)', async () => {
    db.query
      .mockResolvedValueOnce([[{ id: 1, ad: 'Dijital Osiloskop', durum: 'musait' }]])
      .mockResolvedValueOnce([[{
        baslangic_zamani: '2026-12-25T10:00:00.000Z',
        bitis_zamani: '2026-12-25T12:00:00.000Z',
        durum: 'onaylandi'
      }]]);

    const res = await request(app).get('/api/cihazlar/1');

    expect(res.status).toBe(200);
    expect(res.body.cihaz.id).toBe(1);
    expect(res.body.yaklasan_rezervasyonlar).toHaveLength(1);
  });

  it('15. GET /api/cihazlar/:id -> Olmayan cihazda 404 döndürür', async () => {
    db.query.mockResolvedValueOnce([[]]);

    const res = await request(app).get('/api/cihazlar/999');

    expect(res.status).toBe(404);
    expect(res.body.basarili).toBe(false);
  });

  it('16. PUT /api/cihazlar/:id -> Admin yetkisiyle cihazı günceller (200)', async () => {
    db.query
      .mockResolvedValueOnce([[{ id: 1 }]])          // Cihaz varlık kontrolü
      .mockResolvedValueOnce([[{ id: 2 }]])          // Laboratuvar varlık kontrolü
      .mockResolvedValueOnce([{ affectedRows: 1 }]); // UPDATE sonucu

    const res = await request(app)
      .put('/api/cihazlar/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ad: 'Guncel Osiloskop',
        model: 'DS1054Z-PRO',
        seri_no: 'OSL-001',
        durum: 'bakimda',
        laboratuvar_id: 2,
        aciklama: 'Kalibrasyon yapıldı'
      });

    expect(res.status).toBe(200);
    expect(res.body.basarili).toBe(true);
    expect(res.body.cihaz.ad).toBe('Guncel Osiloskop');
    expect(res.body.cihaz.laboratuvar_id).toBe(2);
  });

});
