const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { tokenDogrula, adminKontrol } = require('../middleware/authMiddleware');

// 1. Tüm cihazları listele (İsteğe bağlı ?laboratuvar_id= filtresiyle)
router.get('/', async (req, res) => {
  try {
    const { laboratuvar_id } = req.query;

    let sql = `
      SELECT 
        c.id,
        c.ad,
        c.model,
        c.seri_no,
        c.durum,
        c.aciklama,
        c.laboratuvar_id,
        l.ad AS laboratuvar_adi,
        l.konum AS laboratuvar_konumu
      FROM cihazlar c
      LEFT JOIN laboratuvarlar l ON c.laboratuvar_id = l.id
    `;

    const parametreler = [];

    if (laboratuvar_id) {
      sql += ' WHERE c.laboratuvar_id = ?';
      parametreler.push(laboratuvar_id);
    }

    sql += ' ORDER BY c.id ASC';

    const [cihazlar] = await db.query(sql, parametreler);

    res.json({
      basarili: true,
      toplam: cihazlar.length,
      veriler: cihazlar
    });
  } catch (error) {
    console.error('Cihazlar listelenirken hata:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Cihazlar getirilirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 2. [ADMIN] Cihaz durumunu güncelle (PATCH /api/cihazlar/:id/durum)
router.patch('/:id/durum', tokenDogrula, adminKontrol, async (req, res) => {
  try {
    const cihazId = Number(req.params.id);
    const { durum } = req.body;
    const gecerliDurumlar = ['musait', 'bakimda', 'arizali'];

    if (!Number.isInteger(cihazId) || cihazId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçersiz cihaz numarası.'
      });
    }

    if (!durum || !gecerliDurumlar.includes(durum)) {
      return res.status(400).json({
        basarili: false,
        mesaj: "Geçerli bir cihaz durumu belirtilmelidir ('musait', 'bakimda', 'arizali')."
      });
    }

    const [cihazlar] = await db.query(
      'SELECT id, ad, durum FROM cihazlar WHERE id = ?',
      [cihazId]
    );

    if (cihazlar.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'Güncellenecek cihaz bulunamadı.'
      });
    }

    await db.query(
      'UPDATE cihazlar SET durum = ? WHERE id = ?',
      [durum, cihazId]
    );

    res.json({
      basarili: true,
      mesaj: `"${cihazlar[0].ad}" cihazının durumu "${durum}" olarak güncellendi.`,
      cihaz_id: cihazId,
      durum
    });
  } catch (error) {
    console.error('Cihaz durum güncelleme hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Cihaz durumu güncellenirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

module.exports = router;