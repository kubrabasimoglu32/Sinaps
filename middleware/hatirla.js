const { Kullanici } = require("../models/iliskiler");

// "Beni hatırla" çerezinin adı ve süresi (authController da kullanıyor)
const CEREZ_ADI = "beniHatirla";
const SURE = 1000 * 60 * 60 * 24 * 30;   // 30 gün

// Çerez ayarları:
//   httpOnly → JavaScript ile okunamaz (sayfaya sızan bir kod çerezi çalamaz)
//   signed   → sunucunun gizli anahtarıyla imzalanır; içindeki numara değiştirilirse imza tutmaz
//   sameSite → başka sitelerden gelen isteklere eklenmez
const CEREZ_AYARI = { httpOnly: true, signed: true, sameSite: "lax", maxAge: SURE };

// Oturum yoksa ama "beni hatırla" çerezi varsa: kullanıcıyı bulup oturumu yeniden açar.
// Böylece tarayıcı kapanıp açılsa ya da sunucu yeniden başlasa bile giriş yapılmış kalır.
const hatirlaMiddleware = async (req, res, next) => {
    try {
        const kullaniciId = req.signedCookies[CEREZ_ADI];   // imzası bozuksa false gelir

        if (!req.session.kullanici && kullaniciId) {
            const kisi = await Kullanici.findByPk(Number(kullaniciId));
            if (kisi) {
                req.session.kullanici = { id: kisi.id, ad: kisi.ad, rol: kisi.rol, profilFoto: kisi.profilFoto || null };
            } else {
                res.clearCookie(CEREZ_ADI);   // hesap silinmiş: çerez de gitsin
            }
        }
        next();
    } catch (err) {
        next(err);
    }
};

module.exports = { hatirlaMiddleware, CEREZ_ADI, CEREZ_AYARI };
