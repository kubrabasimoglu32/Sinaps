const { Duyuru, Kullanici, Not } = require("../models/iliskiler");
const { Op } = require("sequelize");
const slugUret = require("../helpers/slug");
const { istatistikGetir } = require("../middleware/sayac");
const { puanVer } = require("../helpers/puan");
const { notOzetleri } = require("../helpers/notListesi");
const { notDosyasiSil } = require("../helpers/notDosyasi");

// ===== YARDIMCILAR =====
// Onay bekleyen notlar, ders ve yükleyen bilgisiyle (eskiden yeniye: ilk gelen ilk incelensin)
const bekleyenListesi = async () => (await notOzetleri({ durum: "beklemede" })).reverse();

// Bekleyen notu yükleyen kişiyle birlikte bulur
const bekleyenNotBul = (id) => Not.findOne({
    where: { id: id, durum: "beklemede" },
    include: [{ model: Kullanici, as: "yukleyenKisi", attributes: ["ad"] }]
});

// Reddetme sebepleri (public/js/sinaps.js'teki listeyle aynı; başka bir değer "Diğer" sayılır)
const RED_SEBEPLERI = ["Okunaksız", "Derse uygun değil", "Kopya içerik", "Eksik ya da yetersiz", "Diğer"];

// İşlemden sonra kullanıcıyı geldiği sayfaya geri gönderir
const geriDon = (req, res) => res.redirect(req.get("Referer") || "/admin/notlar");


// ===== GENEL BAKIŞ: /admin =====
exports.genelBakis = async (req, res, next) => {
    try {
        res.render("admin/panel", {
            title: "Genel bakış",
            aktif: "genel",
            istatistik: istatistikGetir(),
            bekleyenler: await bekleyenListesi()
        });
    } catch (err) {
        next(err);
    }
};

// ===== NOT ONAYLARI: /admin/notlar =====
exports.notOnaylari = async (req, res, next) => {
    try {
        res.render("admin/notlar", {
            title: "Not onayları",
            aktif: "notlar",
            bekleyenler: await bekleyenListesi()
        });
    } catch (err) {
        next(err);
    }
};

// ===== NOTU ONAYLA: POST /admin/notlar/:id/onayla =====
// Not başka bir listeye taşınmaz, sadece durumu "onaylandi" olur
exports.notOnayla = async (req, res, next) => {
    try {
        const not = await bekleyenNotBul(Number(req.params.id));
        if (!not) return geriDon(req, res);

        not.durum = "onaylandi";
        await not.save();

        // Ödül: yükleyene +20 puan
        if (not.yukleyenKisi) await puanVer(not.yukleyenKisi.ad, 20, `Notun onaylandı: ${not.baslik}`);
        geriDon(req, res);
    } catch (err) {
        next(err);
    }
};

// ===== NOTU REDDET: POST /admin/notlar/:id/reddet =====
exports.notReddet = async (req, res, next) => {
    try {
        const not = await bekleyenNotBul(Number(req.params.id));
        if (!not) return geriDon(req, res);

        const yukleyenAd = not.yukleyenKisi ? not.yukleyenKisi.ad : null;
        const baslik = not.baslik;

        // Sebep öğrencinin puan geçmişinde görünür: "Notun reddedildi: X — Sebep: Okunaksız (açıklama)"
        const sebep = RED_SEBEPLERI.includes(req.body.sebep) ? req.body.sebep : "Diğer";
        const aciklama = (req.body.aciklama || "").trim().slice(0, 120);
        const sebepMetni = `Sebep: ${sebep}${aciklama ? ` (${aciklama})` : ""}`;
        const dosya = not.dosya;
        await not.destroy();
        await notDosyasiSil(dosya);   // reddedilen notun dosyası diskte boşuna kalmasın

        // Ceza: yükleyenden -5 puan (puan sıfırın altına düşmez)
        // puan_hareketleri.aciklama en fazla 200 karakter
        if (yukleyenAd) await puanVer(yukleyenAd, -5, `Notun reddedildi: ${baslik} — ${sebepMetni}`.slice(0, 200));
        geriDon(req, res);
    } catch (err) {
        next(err);
    }
};

// ===== DUYURU YARDIMCILARI =====
// Formu hata mesajıyla yeniden gösterir (ekleme ve düzenleme için ortak)
const duyuruFormu = (res, duyuru, hata, eski) => res.render("admin/duyuru-form", {
    title: duyuru ? "Duyuruyu düzenle" : "Yeni duyuru",
    aktif: "duyurular",
    duzenleme: !!duyuru,
    action: duyuru ? `/admin/duyurular/${duyuru.id}/duzenle` : "/admin/duyurular/yeni",
    hata: hata,
    eski: eski
});

// Veritabanındaki slug'lar (haricId verilirse o duyurunun kendi slug'ı hariç)
const duyuruSluglari = async (haricId) => {
    const kosul = haricId ? { id: { [Op.ne]: haricId } } : {};
    return (await Duyuru.findAll({ where: kosul, attributes: ["slug"] })).map(d => d.slug);
};

// ===== DUYURU LİSTESİ: /admin/duyurular =====
exports.duyuruListesi = async (req, res, next) => {
    try {
        const kayitlar = await Duyuru.findAll({
            include: [{ model: Kullanici, attributes: ["ad"] }],
            order: [["tarih", "DESC"], ["id", "DESC"]]
        });
        const sirali = kayitlar.map(d => ({
            id: d.id,
            baslik: d.baslik,
            slug: d.slug,
            tarih: d.tarih,
            icerik: d.icerik,
            yazar: d.Kullanici ? d.Kullanici.ad : "Silinmiş kullanıcı"
        }));
        res.render("admin/duyurular", { title: "Duyurular", aktif: "duyurular", duyurular: sirali });
    } catch (err) {
        next(err);
    }
};

// ===== DUYURU EKLEME FORMU: GET /admin/duyurular/yeni =====
exports.duyuruEkleSayfasi = (req, res) => {
    duyuruFormu(res, null, null, {});
};

// ===== DUYURU KAYDET: POST /admin/duyurular/yeni =====
exports.duyuruEkle = async (req, res, next) => {
    try {
        const baslik = (req.body.baslik || "").trim();
        const icerik = (req.body.icerik || "").trim();

        if (!baslik || !icerik) {
            return duyuruFormu(res, null, "Başlık ve içerik boş bırakılamaz.", { baslik, icerik });
        }

        await Duyuru.create({
            baslik: baslik,
            slug: slugUret(baslik, await duyuruSluglari()),    // ← SLUGIFY burada
            icerik: icerik,
            tarih: new Date().toISOString().slice(0, 10),        // bugün: "2026-11-29"
            kullaniciId: req.session.kullanici.id
        });

        res.redirect("/admin/duyurular");
    } catch (err) {
        next(err);
    }
};

// ===== DUYURU SİL: POST /admin/duyurular/:id/sil =====
exports.duyuruSil = async (req, res, next) => {
    try {
        await Duyuru.destroy({ where: { id: Number(req.params.id) } });
        res.redirect("/admin/duyurular");
    } catch (err) {
        next(err);
    }
};

// ===== DUYURU DÜZENLEME FORMU: GET /admin/duyurular/:id/duzenle =====
exports.duyuruDuzenleSayfasi = async (req, res, next) => {
    try {
        const duyuru = await Duyuru.findByPk(Number(req.params.id), { raw: true });
        if (!duyuru) return res.redirect("/admin/duyurular");

        duyuruFormu(res, duyuru, null, duyuru);   // form, mevcut başlık ve içerikle dolu açılsın
    } catch (err) {
        next(err);
    }
};

// ===== DUYURU GÜNCELLE: POST /admin/duyurular/:id/duzenle =====
exports.duyuruGuncelle = async (req, res, next) => {
    try {
        const duyuru = await Duyuru.findByPk(Number(req.params.id));
        if (!duyuru) return res.redirect("/admin/duyurular");

        const baslik = (req.body.baslik || "").trim();
        const icerik = (req.body.icerik || "").trim();

        if (!baslik || !icerik) {
            return duyuruFormu(res, duyuru, "Başlık ve içerik boş bırakılamaz.", { baslik, icerik });
        }

        // Başlık değiştiyse slug'ı yeniden üret (bu duyurunun kendi slug'ı hariç)
        if (baslik !== duyuru.baslik) {
            duyuru.slug = slugUret(baslik, await duyuruSluglari(duyuru.id));
        }

        duyuru.baslik = baslik;
        duyuru.icerik = icerik;
        await duyuru.save();

        res.redirect("/admin/duyurular");
    } catch (err) {
        next(err);
    }
};
