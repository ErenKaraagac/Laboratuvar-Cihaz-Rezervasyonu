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

// 2. [ADMIN] Yeni cihaz ekle (POST /api/cihazlar)
router.post('/', tokenDogrula, adminKontrol, async (req, res) => {
  try {
    const { ad, model, seri_no, durum, laboratuvar_id, aciklama } = req.body;
    const gecerliDurumlar = ['musait', 'bakimda', 'arizali'];
    const seciliDurum = durum || 'musait';
    const labId = Number(laboratuvar_id);

    if (!ad || !ad.trim() || !Number.isInteger(labId) || labId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Cihaz adı ve geçerli bir laboratuvar seçimi zorunludur.'
      });
    }

    if (!gecerliDurumlar.includes(seciliDurum)) {
      return res.status(400).json({
        basarili: false,
        mesaj: "Geçerli bir cihaz durumu belirtilmelidir ('musait', 'bakimda', 'arizali')."
      });
    }

    const [lablar] = await db.query(
      'SELECT id FROM laboratuvarlar WHERE id = ?',
      [labId]
    );

    if (lablar.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'Seçilen laboratuvar bulunamadı.'
      });
    }

    const [sonuc] = await db.query(
      `INSERT INTO cihazlar (ad, model, seri_no, durum, laboratuvar_id, aciklama)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        ad.trim(),
        model ? model.trim() : null,
        seri_no ? seri_no.trim() : null,
        seciliDurum,
        labId,
        aciklama ? aciklama.trim() : null
      ]
    );

    res.status(201).json({
      basarili: true,
      mesaj: 'Cihaz başarıyla eklendi.',
      cihaz: {
        id: sonuc.insertId,
        ad: ad.trim(),
        model: model ? model.trim() : null,
        seri_no: seri_no ? seri_no.trim() : null,
        durum: seciliDurum,
        laboratuvar_id: labId,
        aciklama: aciklama ? aciklama.trim() : null
      }
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        basarili: false,
        mesaj: 'Bu seri numarasına sahip bir cihaz zaten kayıtlı.'
      });
    }
    console.error('Cihaz ekleme hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Cihaz eklenirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 3. [ADMIN] Cihaz durumunu güncelle (PATCH /api/cihazlar/:id/durum)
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

// 4. [ADMIN] Cihaz sil (DELETE /api/cihazlar/:id -> 204 No Content)
router.delete('/:id', tokenDogrula, adminKontrol, async (req, res) => {
  try {
    const cihazId = Number(req.params.id);

    if (!Number.isInteger(cihazId) || cihazId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçersiz cihaz numarası.'
      });
    }

    const [cihazlar] = await db.query(
      'SELECT id FROM cihazlar WHERE id = ?',
      [cihazId]
    );

    if (cihazlar.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'Silinecek cihaz bulunamadı.'
      });
    }

    await db.query('DELETE FROM cihazlar WHERE id = ?', [cihazId]);

    res.status(204).send();
  } catch (error) {
    console.error('Cihaz silme hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Cihaz silinirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

module.exports = router;
