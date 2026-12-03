const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { tokenDogrula } = require('../middleware/authMiddleware');

// JS Date nesnesini MySQL DATETIME formatına ('YYYY-AA-GG SS:DD:SN') çevirir
function mysqlDatetimeFormatla(tarih) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${tarih.getFullYear()}-${pad(tarih.getMonth() + 1)}-${pad(tarih.getDate())} ${pad(tarih.getHours())}:${pad(tarih.getMinutes())}:${pad(tarih.getSeconds())}`;
}

// Yeni rezervasyon oluştur (POST /api/rezervasyonlar - Korumalı Rota)
router.post('/', tokenDogrula, async (req, res) => {
  try {
    const { cihaz_id, baslangic_zamani, bitis_zamani, amac } = req.body;
    const arastirmaciId = req.kullanici.id;

    // 1. Zorunlu alan kontrolü
    if (!cihaz_id || !baslangic_zamani || !bitis_zamani) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Cihaz seçimi, başlangıç zamanı ve bitiş zamanı zorunludur.'
      });
    }

    // 2. Tarih geçerliliği ve mantık kontrolü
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

    // 3. Cihaz var mı ve rezervasyona müsait mi kontrol et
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

    // 4. Aynı cihaz ve zaman aralığında çakışan aktif rezervasyon var mı kontrol et
    // İki aralığın çakışma koşulu: MevcutBaşlangıç < YeniBitiş VE MevcutBitiş > YeniBaşlangıç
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

    // 5. Çakışma yoksa rezervasyonu veritabanına kaydet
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

module.exports = router;