const { Not, Indirme } = require("../models/iliskiler");

// ===== KURALLAR =====
const BASLANGIC_HAKKI = 5;   // her öğrencinin başlangıçtaki hakkı
const ONAY_ODULU = 3;        // onaylanan her not için kazanılan hak

// Admin ve moderatör notları incelemek zorunda, onlar için sınır yok
const sinirsizMi = (kullanici) => kullanici.rol === "admin" || kullanici.rol === "moderator";

// Kullanıcının hak durumunu hesaplar
// Hak bir sütunda tutulmuyor, her seferinde hesaplanıyor:
//   toplam = 5 + 3 × onaylı not sayısı
//   kalan  = toplam − hak harcayan indirme sayısı
const hakDurumu = async (kullanici) => {
    if (sinirsizMi(kullanici)) return { sinirsiz: true };

    const onayliNot = await Not.count({ where: { kullaniciId: kullanici.id, durum: "onaylandi" } });
    const kullanilan = await Indirme.count({ where: { kullaniciId: kullanici.id, ucretli: true } });
    const toplam = BASLANGIC_HAKKI + ONAY_ODULU * onayliNot;

    return { sinirsiz: false, toplam: toplam, kalan: Math.max(0, toplam - kullanilan) };
};

// Bu indirme hak harcamadan mı yapılacak?
//   - admin/moderatör, - kendi notu, - bu notu daha önce indirmiş
const ucretsizMi = async (kullanici, not) => {
    if (sinirsizMi(kullanici)) return true;
    if (not.kullaniciId === kullanici.id) return true;
    const onceki = await Indirme.findOne({ where: { kullaniciId: kullanici.id, notId: not.id } });
    return !!onceki;
};

module.exports = { BASLANGIC_HAKKI, ONAY_ODULU, hakDurumu, ucretsizMi };
