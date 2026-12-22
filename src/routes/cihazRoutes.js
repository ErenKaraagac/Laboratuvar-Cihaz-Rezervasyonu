const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { tokenDogrula, adminKontrol } = require('../middleware/authMiddleware');

const GECERLI_DURUMLAR = ['musait', 'bakimda', 'arizali'];

// 1. Tüm cihazları listele (arama, durum, laboratuvar ve isteğe bağlı sayfalama)
router.get('/', async (req, res) => {
  try {
    const { laboratuvar_id, durum, arama } = req.query;
    const whereKosullari = [];
    const parametreler = [];

    if (laboratuvar_id !== undefined && laboratuvar_id !== '') {
      const labId = Number(laboratuvar_id);
      if (!Number.isInteger(labId) || labId <= 0) {
        return res.status(400).json({
          basarili: false,
          mesaj: 'Geçersiz laboratuvar numarası.'
        });
      }
      whereKosullari.push('c.laboratuvar_id = ?');
      parametreler.push(labId);
    }

    if (durum !== undefined && durum !== '') {
      if (!GECERLI_DURUMLAR.includes(durum)) {
        return res.status(400).json({
          basarili: false,
          mesaj: "Geçersiz durum filtresi ('musait', 'bakimda', 'arizali')."
        });
      }
      whereKosullari.push('c.durum = ?');
      parametreler.push(durum);
    }

    if (arama !== undefined && arama.trim() !== '') {
      const aranan = `%${arama.trim()}%`;
      whereKosullari.push('(c.ad LIKE ? OR c.model LIKE ? OR c.seri_no LIKE ?)');
      parametreler.push(aranan, aranan, aranan);
    }

    const whereSql = whereKosullari.length > 0
      ? ` WHERE ${whereKosullari.join(' AND ')}`
      : '';

    const temelSelect = `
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
      ${whereSql}
      ORDER BY c.id ASC
    `;

    const sayfalamaAktif = req.query.sayfa !== undefined || req.query.limit !== undefined;

    if (!sayfalamaAktif) {
      const [cihazlar] = await db.query(temelSelect, parametreler);
      return res.json({
        basarili: true,
        toplam: cihazlar.length,
        sayfa: 1,
        limit: cihazlar.length,
        toplam_sayfa: 1,
        veriler: cihazlar
      });
    }

    const sayfaHam = Number(req.query.sayfa);
    const limitHam = Number(req.query.limit);
    const sayfa = Number.isInteger(sayfaHam) && sayfaHam > 0 ? sayfaHam : 1;
    const limit = Number.isInteger(limitHam) && limitHam > 0 ? Math.min(limitHam, 50) : 6;
    const offset = (sayfa - 1) * limit;

    const [sayimSonuc] = await db.query(
      `SELECT COUNT(*) AS toplam FROM cihazlar c${whereSql}`,
      parametreler
    );
    const toplamKayit = Number(sayimSonuc[0]?.toplam || 0);
    const toplamSayfa = Math.max(1, Math.ceil(toplamKayit / limit));

    const [cihazlar] = await db.query(
      `${temelSelect} LIMIT ? OFFSET ?`,
      [...parametreler, limit, offset]
    );

    res.json({
      basarili: true,
      toplam: toplamKayit,
      sayfa,
      limit,
      toplam_sayfa: toplamSayfa,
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

// 2. Tekil cihaz detayı ve yaklaşan dolu saatler (GET /api/cihazlar/:id)
router.get('/:id', async (req, res) => {
  try {
    const cihazId = Number(req.params.id);

    if (!Number.isInteger(cihazId) || cihazId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçersiz cihaz numarası.'
      });
    }

    const [cihazlar] = await db.query(
      `SELECT
        c.id,
        c.ad,
        c.model,
        c.seri_no,
        c.durum,
        c.aciklama,
        c.laboratuvar_id,
        c.olusturma_tarihi,
        l.ad AS laboratuvar_adi,
        l.konum AS laboratuvar_konumu,
        l.kapasite AS laboratuvar_kapasitesi
      FROM cihazlar c
      LEFT JOIN laboratuvarlar l ON c.laboratuvar_id = l.id
      WHERE c.id = ?`,
      [cihazId]
    );

    if (cihazlar.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'Cihaz bulunamadı.'
      });
    }

    // Kişisel veri paylaşmadan yalnızca yaklaşan dolu zaman aralıklarını döndür
    const [rezervasyonlar] = await db.query(
      `SELECT baslangic_zamani, bitis_zamani, durum
       FROM rezervasyonlar
       WHERE cihaz_id = ?
         AND durum IN ('beklemede', 'onaylandi')
         AND bitis_zamani >= NOW()
       ORDER BY baslangic_zamani ASC
       LIMIT 10`,
      [cihazId]
    );

    res.json({
      basarili: true,
      cihaz: cihazlar[0],
      yaklasan_rezervasyonlar: rezervasyonlar
    });
  } catch (error) {
    console.error('Cihaz detayı hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Cihaz detayı getirilirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 3. [ADMIN] Yeni cihaz ekle (POST /api/cihazlar)
router.post('/', tokenDogrula, adminKontrol, async (req, res) => {
  try {
    const { ad, model, seri_no, durum, laboratuvar_id, aciklama } = req.body;
    const seciliDurum = durum || 'musait';
    const labId = Number(laboratuvar_id);

    if (!ad || !ad.trim() || !Number.isInteger(labId) || labId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Cihaz adı ve geçerli bir laboratuvar seçimi zorunludur.'
      });
    }

    if (!GECERLI_DURUMLAR.includes(seciliDurum)) {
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

// 4. [ADMIN] Cihaz bilgilerini düzenle (PUT /api/cihazlar/:id)
router.put('/:id', tokenDogrula, adminKontrol, async (req, res) => {
  try {
    const cihazId = Number(req.params.id);
    const { ad, model, seri_no, durum, laboratuvar_id, aciklama } = req.body;
    const seciliDurum = durum || 'musait';
    const labId = Number(laboratuvar_id);

    if (!Number.isInteger(cihazId) || cihazId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçersiz cihaz numarası.'
      });
    }

    if (!ad || !ad.trim() || !Number.isInteger(labId) || labId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Cihaz adı ve geçerli bir laboratuvar seçimi zorunludur.'
      });
    }

    if (!GECERLI_DURUMLAR.includes(seciliDurum)) {
      return res.status(400).json({
        basarili: false,
        mesaj: "Geçerli bir cihaz durumu belirtilmelidir ('musait', 'bakimda', 'arizali')."
      });
    }

    const [mevcut] = await db.query(
      'SELECT id FROM cihazlar WHERE id = ?',
      [cihazId]
    );

    if (mevcut.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'Düzenlenecek cihaz bulunamadı.'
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

    await db.query(
      `UPDATE cihazlar
       SET ad = ?, model = ?, seri_no = ?, durum = ?, laboratuvar_id = ?, aciklama = ?
       WHERE id = ?`,
      [
        ad.trim(),
        model ? model.trim() : null,
        seri_no ? seri_no.trim() : null,
        seciliDurum,
        labId,
        aciklama ? aciklama.trim() : null,
        cihazId
      ]
    );

    res.json({
      basarili: true,
      mesaj: 'Cihaz bilgileri başarıyla güncellendi.',
      cihaz: {
        id: cihazId,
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
        mesaj: 'Bu seri numarasına sahip başka bir cihaz zaten kayıtlı.'
      });
    }
    console.error('Cihaz düzenleme hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Cihaz güncellenirken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 5. [ADMIN] Cihaz durumunu güncelle (PATCH /api/cihazlar/:id/durum)
router.patch('/:id/durum', tokenDogrula, adminKontrol, async (req, res) => {
  try {
    const cihazId = Number(req.params.id);
    const { durum } = req.body;

    if (!Number.isInteger(cihazId) || cihazId <= 0) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Geçersiz cihaz numarası.'
      });
    }

    if (!durum || !GECERLI_DURUMLAR.includes(durum)) {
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

// 6. [ADMIN] Cihaz sil (DELETE /api/cihazlar/:id -> 204 No Content)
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
