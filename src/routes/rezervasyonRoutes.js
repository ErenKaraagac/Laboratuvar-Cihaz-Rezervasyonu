const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { tokenDogrula, adminKontrol } = require('../middleware/authMiddleware');

// JS Date nesnesini MySQL DATETIME formatına ('YYYY-AA-GG SS:DD:SN') çevirir
function mysqlDatetimeFormatla(tarih) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${tarih.getFullYear()}-${pad(tarih.getMonth() + 1)}-${pad(tarih.getDate())} ${pad(tarih.getHours())}:${pad(tarih.getMinutes())}:${pad(tarih.getSeconds())}`;
}

// 1. Yeni rezervasyon oluştur (POST /api/rezervasyonlar - Korumalı Rota)
router.post('/', tokenDogrula, async (req, res) => {
  try {
    const { cihaz_id, baslangic_zamani, bitis_zamani, amac } = req.body;
    const arastirmaciId = req.kullanici.id;

    if (!cihaz_id || !baslangic_zamani || !bitis_zamani) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Cihaz seçimi, başlangıç zamanı ve bitiş zamanı zorunludur.'
      });
    }

    const baslangic = new Date(baslangic_zamani);
    const bitis = new Date(bitis_zamani);

    if (Number.isNaN(baslangic.getTime()) || Number.isNaN(bitis.getTime())) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçersiz tarih veya saat formatı gönderildi.'
      });
    }

    if (bitis <= baslangic) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Bitiş zamanı, başlangıç zamanından sonra olmalıdır.'
      });
    }

    if (baslangic.getTime() < Date.now() - 60000) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçmiş bir tarih veya saat için rezervasyon oluşturulamaz.'
      });
    }

    const baslangicStr = mysqlDatetimeFormatla(baslangic);
    const bitisStr = mysqlDatetimeFormatla(bitis);

    const [cihazlar] = await db.query(
      'SELECT id, ad, durum FROM cihazlar WHERE id = ?',
      [cihaz_id]
    );

    if (cihazlar.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'Seçilen cihaz sistemde bulunamadı.'
      });
    }

    const cihaz = cihazlar[0];
    if (cihaz.durum !== 'musait') {
      return res.status(400).json({
        basarili: false,
        mesaj: `"${cihaz.ad}" şu an "${cihaz.durum}" durumunda olduğu için rezerve edilemez.`
      });
    }

    const [cakisanlar] = await db.query(
      `SELECT id, baslangic_zamani, bitis_zamani, durum
       FROM rezervasyonlar
       WHERE cihaz_id = ?
         AND durum IN ('beklemede', 'onaylandi')
         AND baslangic_zamani < ?
         AND bitis_zamani > ?`,
      [cihaz_id, bitisStr, baslangicStr]
    );

    if (cakisanlar.length > 0) {
      return res.status(409).json({
        basarili: false,
        mesaj: 'Seçilen tarih ve saat aralığında bu cihaz için başka bir rezervasyon bulunuyor.',
        cakisan_rezervasyon: cakisanlar[0]
      });
    }

    const [sonuc] = await db.query(
      `INSERT INTO rezervasyonlar (arastirmaci_id, cihaz_id, baslangic_zamani, bitis_zamani, amac)
       VALUES (?, ?, ?, ?, ?)`,
      [arastirmaciId, cihaz_id, baslangicStr, bitisStr, amac ? amac.trim() : null]
    );

    res.status(201).json({
      basarili: true,
      mesaj: 'Rezervasyon talebiniz başarıyla oluşturuldu.',
      rezervasyon: {
        id: sonuc.insertId,
        arastirmaci_id: arastirmaciId,
        cihaz_id: Number(cihaz_id),
        cihaz_adi: cihaz.ad,
        baslangic_zamani: baslangicStr,
        bitis_zamani: bitisStr,
        amac: amac ? amac.trim() : null,
        durum: 'beklemede'
      }
    });
  } catch (error) {
    console.error('Rezervasyon oluşturma hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Rezervasyon oluşturulurken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 2. Giriş yapan araştırmacının kendi rezervasyonlarını listele (GET /api/rezervasyonlar/benim)
router.get('/benim', tokenDogrula, async (req, res) => {
  try {
    const sql = `
      SELECT 
        r.id,
        r.cihaz_id,
        c.ad AS cihaz_adi,
        c.model AS cihaz_model,
        c.seri_no AS cihaz_seri_no,
        l.ad AS laboratuvar_adi,
        l.konum AS laboratuvar_konumu,
        r.baslangic_zamani,
        r.bitis_zamani,
        r.amac,
        r.durum,
        r.olusturma_tarihi
      FROM rezervasyonlar r
      INNER JOIN cihazlar c ON r.cihaz_id = c.id
      LEFT JOIN laboratuvarlar l ON c.laboratuvar_id = l.id
      WHERE r.arastirmaci_id = ?
      ORDER BY r.baslangic_zamani DESC
    `;

    const [rezervasyonlar] = await db.query(sql, [req.kullanici.id]);

    res.json({
      basarili: true,
      toplam: rezervasyonlar.length,
      veriler: rezervasyonlar
    });
  } catch (error) {
    console.error('Kullanıcı rezervasyonları listelenirken hata:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Rezervasyonlar getirilirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 3. Rezervasyon iptal et (PATCH /api/rezervasyonlar/:id/iptal)
router.patch('/:id/iptal', tokenDogrula, async (req, res) => {
  try {
    const rezervasyonId = Number(req.params.id);

    if (!Number.isInteger(rezervasyonId) || rezervasyonId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçersiz rezervasyon numarası.'
      });
    }

    const [satirlar] = await db.query(
      'SELECT id, arastirmaci_id, durum FROM rezervasyonlar WHERE id = ?',
      [rezervasyonId]
    );

    if (satirlar.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'İptal edilecek rezervasyon bulunamadı.'
      });
    }

    const rezervasyon = satirlar[0];

    if (rezervasyon.arastirmaci_id !== req.kullanici.id && req.kullanici.rol !== 'admin') {
      return res.status(403).json({
        basarili: false,
        mesaj: 'Yalnızca kendi oluşturduğunuz rezervasyonları iptal edebilirsiniz.'
      });
    }

    if (rezervasyon.durum === 'iptal') {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Bu rezervasyon zaten iptal edilmiş.'
      });
    }

    if (rezervasyon.durum === 'tamamlandi') {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Tamamlanmış bir rezervasyon iptal edilemez.'
      });
    }

    await db.query(
      "UPDATE rezervasyonlar SET durum = 'iptal' WHERE id = ?",
      [rezervasyonId]
    );

    res.json({
      basarili: true,
      mesaj: 'Rezervasyon başarıyla iptal edildi.',
      rezervasyon_id: rezervasyonId,
      durum: 'iptal'
    });
  } catch (error) {
    console.error('Rezervasyon iptal hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Rezervasyon iptal edilirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 4. [ADMIN] Tüm rezervasyonları listele (GET /api/rezervasyonlar?durum=beklemede)
router.get('/', tokenDogrula, adminKontrol, async (req, res) => {
  try {
    const { durum } = req.query;
    const gecerliDurumlar = ['beklemede', 'onaylandi', 'iptal', 'tamamlandi'];

    let sql = `
      SELECT 
        r.id,
        r.arastirmaci_id,
        a.ad_soyad AS arastirmaci_adi,
        a.email AS arastirmaci_email,
        a.bolum AS arastirmaci_bolum,
        r.cihaz_id,
        c.ad AS cihaz_adi,
        c.model AS cihaz_model,
        l.ad AS laboratuvar_adi,
        r.baslangic_zamani,
        r.bitis_zamani,
        r.amac,
        r.durum,
        r.olusturma_tarihi
      FROM rezervasyonlar r
      INNER JOIN arastirmacilar a ON r.arastirmaci_id = a.id
      INNER JOIN cihazlar c ON r.cihaz_id = c.id
      LEFT JOIN laboratuvarlar l ON c.laboratuvar_id = l.id
    `;

    const parametreler = [];
    if (durum) {
      if (!gecerliDurumlar.includes(durum)) {
        return res.status(400).json({
          basarili: false,
          mesaj: 'Geçersiz durum filtresi.'
        });
      }
      sql += ' WHERE r.durum = ?';
      parametreler.push(durum);
    }

    sql += " ORDER BY FIELD(r.durum, 'beklemede', 'onaylandi', 'tamamlandi', 'iptal'), r.baslangic_zamani ASC";

    const [rezervasyonlar] = await db.query(sql, parametreler);

    res.json({
      basarili: true,
      toplam: rezervasyonlar.length,
      veriler: rezervasyonlar
    });
  } catch (error) {
    console.error('Admin rezervasyon listeleme hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Tüm rezervasyonlar getirilirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 5. [ADMIN] Rezervasyon durumunu güncelle: Onayla / Reddet / Tamamla (PATCH /api/rezervasyonlar/:id/durum)
router.patch('/:id/durum', tokenDogrula, adminKontrol, async (req, res) => {
  try {
    const rezervasyonId = Number(req.params.id);
    const { durum } = req.body;
    const gecerliDurumlar = ['beklemede', 'onaylandi', 'iptal', 'tamamlandi'];

    if (!Number.isInteger(rezervasyonId) || rezervasyonId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçersiz rezervasyon numarası.'
      });
    }

    if (!durum || !gecerliDurumlar.includes(durum)) {
      return res.status(400).json({
        basarili: false,
        mesaj: "Geçerli bir durum belirtilmelidir ('beklemede', 'onaylandi', 'iptal', 'tamamlandi')."
      });
    }

    const [satirlar] = await db.query(
      'SELECT id, cihaz_id, baslangic_zamani, bitis_zamani, durum FROM rezervasyonlar WHERE id = ?',
      [rezervasyonId]
    );

    if (satirlar.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'Rezervasyon kaydı bulunamadı.'
      });
    }

    const mevcut = satirlar[0];

    // Onaylanıyorsa aynı cihaz ve saat aralığında başka onaylı kayıt olmadığından emin ol
    if (durum === 'onaylandi') {
      const [cakisanOnayli] = await db.query(
        `SELECT id FROM rezervasyonlar
         WHERE cihaz_id = ?
           AND id <> ?
           AND durum = 'onaylandi'
           AND baslangic_zamani < ?
           AND bitis_zamani > ?`,
        [mevcut.cihaz_id, rezervasyonId, mevcut.bitis_zamani, mevcut.baslangic_zamani]
      );

      if (cakisanOnayli.length > 0) {
        return res.status(409).json({
          basarili: false,
          mesaj: 'Bu saat aralığında aynı cihaz için zaten onaylanmış başka bir rezervasyon var.'
        });
      }
    }

    await db.query(
      'UPDATE rezervasyonlar SET durum = ? WHERE id = ?',
      [durum, rezervasyonId]
    );

    res.json({
      basarili: true,
      mesaj: `Rezervasyon durumu "${durum}" olarak güncellendi.`,
      rezervasyon_id: rezervasyonId,
      durum
    });
  } catch (error) {
    console.error('Rezervasyon durum güncelleme hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Rezervasyon durumu güncellenirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

module.exports = router;