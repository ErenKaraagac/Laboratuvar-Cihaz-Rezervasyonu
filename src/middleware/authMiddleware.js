const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'bmb315_lab_rezervasyon_gizli_anahtar_2026';

// Gelen istekteki JWT token'ı doğrular
function tokenDogrula(req, res, next) {
  const authHeader = req.headers.authorization;

  // Header var mı ve "Bearer TOKEN" formatında mı kontrol et
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      basarili: false,
      mesaj: 'Erişim reddedildi. Geçerli bir oturum anahtarı (token) bulunamadı.'
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const cozulmusVeri = jwt.verify(token, JWT_SECRET);
    req.kullanici = cozulmusVeri; // { id, email, rol, ad_soyad }
    next();
  } catch (error) {
    const suresiDolmusMu = error.name === 'TokenExpiredError';
    return res.status(401).json({
      basarili: false,
      mesaj: suresiDolmusMu
        ? 'Oturum süreniz doldu. Lütfen tekrar giriş yapın.'
        : 'Geçersiz oturum anahtarı (token).'
    });
  }
}

// Sadece 'admin' rolüne sahip kullanıcıların erişmesine izin verir
function adminKontrol(req, res, next) {
  if (!req.kullanici || req.kullanici.rol !== 'admin') {
    return res.status(403).json({
      basarili: false,
      mesaj: 'Bu işlem için yönetici (admin) yetkisi gereklidir.'
    });
  }
  next();
}

module.exports = {
  tokenDogrula,
  adminKontrol
};