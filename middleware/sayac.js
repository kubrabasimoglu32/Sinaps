const crypto = require("crypto");
const { Op, fn, col } = require("sequelize");
const Ziyaret = require("../models/Ziyaret");

// ===================================================
// AYARLAR VE BELLEKTEKİ ÖNBELLEK
// ===================================================
// Asıl kayıtlar veritabanında (ziyaretler tablosu). Her sayfa açılışında veritabanına
// gitmemek için sayılar bellekte de tutulur; sunucu açılınca veritabanından yüklenir.
const CEVRIMICI_SURE = 5 * 60 * 1000;   // 5 dakika (milisaniye)

let sayilar = { toplam: 0, gunluk: {} };   // gunluk: { "2026-12-16": 14, ... }
let bugunSayilanlar = new Set();            // bugün sayılmış IP özetleri
let setinGunu = null;                       // Set hangi güne ait (gün değişince boşalır)
let hazirlik = null;                        // önbelleğin veritabanından yüklenmesi (bir kez)

const aktifOturumlar = new Map();           // oturum kimliği → { zaman, uye } (çevrimiçi için)


// ===================================================
// YARDIMCI FONKSİYONLAR
// ===================================================

// Türkiye saatine göre "2026-12-16" biçiminde gün anahtarı
const gunAnahtari = (tarih = new Date()) =>
    tarih.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

// IP adresini geri çevrilemeyen bir özete çevirir (HMAC-SHA256, gizli anahtarla)
// Aynı IP her zaman aynı özeti verir, böylece sayma çalışır; ama özetten IP bulunamaz.
const ipOzeti = (ip) =>
    crypto.createHmac("sha256", process.env.OTURUM_ANAHTARI || "sinaps")
        .update(ip)
        .digest("hex");

// İsteğin IP adresi. "::ffff:10.0.0.5" gibi IPv6 biçimindeki IPv4 adresleri sadeleştirilir.
const istekIp = (req) => (req.ip || "").replace(/^::ffff:/, "");

// Önbelleği veritabanından doldurur: toplam tekil ziyaretçi, son 7 gün, bugün sayılanlar
const hazirla = async () => {
    const bugun = gunAnahtari();
    const yediGunOnce = gunAnahtari(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000));

    // Toplam: tablodaki FARKLI IP özetlerinin sayısı (COUNT(DISTINCT ipOzeti))
    const toplam = await Ziyaret.count({ distinct: true, col: "ipOzeti" });

    // Son 7 gün: her günün satır sayısı (GROUP BY gun)
    const gunler = await Ziyaret.findAll({
        attributes: ["gun", [fn("COUNT", col("id")), "sayi"]],
        where: { gun: { [Op.gte]: yediGunOnce } },
        group: ["gun"],
        raw: true
    });
    const gunluk = {};
    gunler.forEach(g => { gunluk[g.gun] = Number(g.sayi); });

    // Bugün sayılmış olanlar (sunucu gün içinde yeniden başlarsa aynı kişi tekrar sayılmasın)
    const bugunkuler = await Ziyaret.findAll({ where: { gun: bugun }, attributes: ["ipOzeti"], raw: true });

    sayilar = { toplam, gunluk };
    bugunSayilanlar = new Set(bugunkuler.map(z => z.ipOzeti));
    setinGunu = bugun;
};

// Bu IP bugün ilk kez geldiyse veritabanına yazar ve sayıları günceller
const ziyaretiKaydet = async (ozet, bugun) => {
    // Gün değiştiyse bugünün listesi boşalır
    if (setinGunu !== bugun) {
        bugunSayilanlar = new Set();
        setinGunu = bugun;
    }
    if (bugunSayilanlar.has(ozet)) return;   // bugün zaten sayıldı: veritabanına gitme
    bugunSayilanlar.add(ozet);               // aynı anda gelen ikinci istek tekrar saymasın

    const [, yeniMi] = await Ziyaret.findOrCreate({ where: { ipOzeti: ozet, gun: bugun } });
    if (!yeniMi) return;

    sayilar.gunluk[bugun] = (sayilar.gunluk[bugun] || 0) + 1;

    // Bu IP daha önceki günlerde hiç gelmemişse toplam tekil ziyaretçi de artar
    const onceki = await Ziyaret.count({ where: { ipOzeti: ozet, gun: { [Op.ne]: bugun } } });
    if (onceki === 0) sayilar.toplam++;
};

// Son 5 dakikada aktif olanları sayar, eskileri listeden atar
const cevrimiciSay = () => {
    const sinir = Date.now() - CEVRIMICI_SURE;
    let uye = 0;

    for (const [oturumId, bilgi] of aktifOturumlar) {
        if (bilgi.zaman < sinir) {
            aktifOturumlar.delete(oturumId);   // 5 dakikadır sessiz: artık çevrimiçi değil
        } else if (bilgi.uye) {
            uye++;
        }
    }
    return { toplam: aktifOturumlar.size, uye: uye };
};

// Footer ve admin paneli için bütün istatistikleri hazırlar (bellekten, hızlı)
const istatistikGetir = () => {
    const bugun = gunAnahtari();

    // Son 7 günün tekil ziyaretçi sayıları (eskiden yeniye; son eleman bugün)
    const son7gun = [];
    for (let i = 6; i >= 0; i--) {
        const gun = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        son7gun.push(sayilar.gunluk[gunAnahtari(gun)] || 0);
    }

    const cevrimici = cevrimiciSay();
    return {
        bugun: sayilar.gunluk[bugun] || 0,   // bugün gelen farklı IP sayısı
        toplam: sayilar.toplam,              // şimdiye kadar gelen farklı IP sayısı
        cevrimici: cevrimici.toplam,
        uyeCevrimici: cevrimici.uye,
        son7gun: son7gun
    };
};


// ===================================================
// MIDDLEWARE: Her istekte çalışır
// ===================================================
const sayacMiddleware = async (req, res, next) => {
    try {
        // İlk istekte önbelleği veritabanından yükle (başarısız olursa sonraki istekte tekrar dener)
        if (!hazirlik) hazirlik = hazirla().catch((err) => { hazirlik = null; throw err; });
        await hazirlik;

        // 1) Ziyaretçi sayacı: bu IP bugün sayılmadıysa say
        await ziyaretiKaydet(ipOzeti(istekIp(req)), gunAnahtari());
    } catch (err) {
        // Sayaç bozulsa bile site çalışmaya devam etsin
        console.error("Sayaç hatası:", err.message);
    }

    // 2) Çevrimiçi: bu oturumun son görülme zamanını güncelle
    aktifOturumlar.set(req.sessionID, {
        zaman: Date.now(),
        uye: !!req.session.kullanici
    });

    // 3) Bütün sayfalara gönder (footer için)
    res.locals.istatistik = istatistikGetir();
    next();
};

module.exports = { sayacMiddleware, istatistikGetir };
