const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const db = require('../config/db');

// Yeni araştırmacı kaydı (POST /api/auth/register)
router.post('/register', async (req, res) => {
  try {
    const { ad_soyad, sifre, bolum } = req.body;
    const email = req.body.email || req.body.eposta;

    // 1. Zorunlu alan kontrolü
    if (!ad_soyad || !email || !sifre) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Ad soyad, e-posta ve şifre alanları zorunludur.'
      });
    }

    if (sifre.length < 6) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'Şifre en az 6 karakter olmalıdır.'
      });
    }

    const temizEmail = email.trim().toLowerCase();

    // 2. E-posta daha önce kayıtlı mı kontrol et
    const [mevcutKullanici] = await db.query(
      'SELECT id FROM arastirmacilar WHERE email = ?',
      [temizEmail]
    );

    if (mevcutKullanici.length > 0) {
      return res.status(409).json({
        basarili: false,
        mesaj: 'Bu e-posta adresi ile zaten bir kayıt bulunuyor.'
      });
    }

    // 3. Şifreyi hash'le ve veritabanına kaydet (rol sütunu varsayılan 'arastirmaci' atanır)
    const salt = await bcrypt.genSalt(10);
    const sifreHash = await bcrypt.hash(sifre, salt);

    const [sonuc] = await db.query(
      'INSERT INTO arastirmacilar (ad_soyad, email, sifre_hash, bolum) VALUES (?, ?, ?, ?)',
      [ad_soyad.trim(), temizEmail, sifreHash, bolum ? bolum.trim() : null]
    );

    res.status(201).json({
      basarili: true,
      mesaj: 'Araştırmacı kaydı başarıyla oluşturuldu.',
      kullanici: {
        id: sonuc.insertId,
        ad_soyad: ad_soyad.trim(),
        email: temizEmail,
        rol: 'arastirmaci',
        bolum: bolum ? bolum.trim() : null
      }
    });
  } catch (error) {
    console.error('Kayıt hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Kayıt işlemi sırasında sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

module.exports = router;