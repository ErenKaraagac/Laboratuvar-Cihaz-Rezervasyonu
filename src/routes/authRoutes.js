const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();
const db = require('../config/db');
const { tokenDogrula } = require('../middleware/authMiddleware');

const JWT_SECRET = process.env.JWT_SECRET || 'bmb315_lab_rezervasyon_gizli_anahtar_2026';

// 1. Yeni araştırmacı kaydı (POST /api/auth/register)
router.post('/register', async (req, res) => {
  try {
    const { ad_soyad, sifre, bolum } = req.body;
    const email = req.body.email || req.body.eposta;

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

// 2. Araştırmacı girişi (POST /api/auth/login)
router.post('/login', async (req, res) => {
  try {
    const { sifre } = req.body;
    const email = req.body.email || req.body.eposta;

    if (!email || !sifre) {
      return res.status(400).json({
        basarili: false,
        mesaj: 'E-posta ve şifre alanları zorunludur.'
      });
    }

    const temizEmail = email.trim().toLowerCase();

    const [satirlar] = await db.query(
      'SELECT id, ad_soyad, email, sifre_hash, rol, bolum FROM arastirmacilar WHERE email = ?',
      [temizEmail]
    );

    if (satirlar.length === 0) {
      return res.status(401).json({
        basarili: false,
        mesaj: 'E-posta veya şifre hatalı.'
      });
    }

    const kullanici = satirlar[0];

    const sifreDogruMu = await bcrypt.compare(sifre, kullanici.sifre_hash);
    if (!sifreDogruMu) {
      return res.status(401).json({
        basarili: false,
        mesaj: 'E-posta veya şifre hatalı.'
      });
    }

    const token = jwt.sign(
      {
        id: kullanici.id,
        email: kullanici.email,
        rol: kullanici.rol,
        ad_soyad: kullanici.ad_soyad
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      basarili: true,
      mesaj: 'Giriş başarılı.',
      token,
      kullanici: {
        id: kullanici.id,
        ad_soyad: kullanici.ad_soyad,
        email: kullanici.email,
        rol: kullanici.rol,
        bolum: kullanici.bolum
      }
    });
  } catch (error) {
    console.error('Giriş hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Giriş işlemi sırasında sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

// 3. Giriş yapmış kullanıcının kendi profil bilgisi (GET /api/auth/me - Korumalı Rota)
router.get('/me', tokenDogrula, async (req, res) => {
  try {
    const [satirlar] = await db.query(
      'SELECT id, ad_soyad, email, rol, bolum, olusturma_tarihi FROM arastirmacilar WHERE id = ?',
      [req.kullanici.id]
    );

    if (satirlar.length === 0) {
      return res.status(404).json({
        basarili: false,
        mesaj: 'Kullanıcı bulunamadı.'
      });
    }

    res.json({
      basarili: true,
      kullanici: satirlar[0]
    });
  } catch (error) {
    console.error('Profil getirme hatası:', error.message);
    res.status(500).json({
      basarili: false,
      mesaj: 'Profil bilgileri alınırken sunucu hatası oluştu.',
      hata: error.message
    });
  }
});

module.exports = router;