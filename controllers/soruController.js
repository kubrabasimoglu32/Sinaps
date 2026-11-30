const { Soru, Cevap, Kullanici, Ders, Not } = require("../models/iliskiler");
const slugUret = require("../helpers/slug");
const seviyeBul = require("../helpers/seviye");
const { puanVer } = require("../helpers/puan");

// ===================================================
// YARDIMCI FONKSİYONLAR
// ===================================================
// Ders listesini veritabanından düz nesne olarak getirir ({ id, ad, slug, bolumId })
const dersleriGetir = () => Ders.findAll({ order: [["ad", "ASC"]], raw: true });
const bugun = () => new Date().toISOString().slice(0, 10);
const bulunamadi = (res) => res.status(404).render("404", { title: "Sayfa bulunamadı" });

// Soru sayfasında gösterilecek mesajlar (?durum=...)
const MESAJLAR = {
    soru:           { tur: "success", metin: "Sorun yayınlandı. +1 puan kazandın." },
    cevap:          { tur: "success", metin: "Cevabın gönderildi. +5 puan kazandın." },
    cevapKendi:     { tur: "success", metin: "Cevabın gönderildi." },
    cevapSilindi:   { tur: "success", metin: "Cevabın silindi. Bu cevaptan kazandığın puan geri alındı." },
    soruSilinemez:  { tur: "danger",  metin: "Başkalarının cevap yazdığı bir soruyu silemezsin." }
};

// Kullanıcının adını ve seviyesini verir
const kisiOzeti = (k) => k
    ? { ad: k.ad, seviye: seviyeBul(k.puan) }
    : { ad: "Silinmiş kullanıcı", seviye: "" };


// ===================================================
// SAYFALAR
// ===================================================

// ===== SORU LİSTESİ: /sorular =====
exports.liste = async (req, res, next) => {
    try {
        const kayitlar = await Soru.findAll({
            include: [
                { model: Kullanici, attributes: ["ad"] },
                { model: Cevap, attributes: ["id"] },
                { model: Ders, as: "ders", attributes: ["id", "ad", "slug", "bolumId"] }
            ],
            order: [["tarih", "DESC"]]
        });

        const liste = kayitlar.map(s => ({
            id: s.id,
            baslik: s.baslik,
            slug: s.slug,
            icerik: s.icerik,
            tarih: s.tarih,
            dersId: s.dersId,
            enIyiCevapId: s.enIyiCevapId,
            soran: s.Kullanici ? s.Kullanici.ad : "",
            ders: s.ders ? s.ders.get({ plain: true }) : null,
            cevapSayisi: s.Cevaps.length
        }));

        res.render("sorular", { title: "Soru-Cevap", sorular: liste });
    } catch (err) {
        next(err);
    }
};

// ===== SORU DETAY: /soru/:slug =====
exports.detay = async (req, res, next) => {
    try {
        const soru = await Soru.findOne({
            where: { slug: req.params.slug },
            include: [
                { model: Kullanici, attributes: ["ad", "puan"] },
                { model: Cevap, include: [{ model: Kullanici, attributes: ["ad", "puan"] }] }
            ]
        });
        if (!soru) return bulunamadi(res);

        const oturum = req.session.kullanici;

        const tumCevaplar = soru.Cevaps.map(c => ({
            id: c.id,
            soruId: c.soruId,
            benimMi: !!oturum && oturum.id === c.kullaniciId,   // kendi cevabıysa "Sil" düğmesi
            yazan: c.Kullanici ? c.Kullanici.ad : "",
            tarih: c.tarih,
            icerik: c.icerik,
            kisi: kisiOzeti(c.Kullanici)
        }));

        // En iyi cevap en üstte, diğerleri altında
        const enIyi = tumCevaplar.filter(c => c.id === soru.enIyiCevapId);
        const digerleri = tumCevaplar.filter(c => c.id !== soru.enIyiCevapId);

        // Sayfaya bakan kişi soruyu soran kişi mi? ("En iyi seç" ve "Sil" butonları için)
        const soranBenim = !!oturum && oturum.id === soru.kullaniciId;

        // Soru sadece başkalarının cevabı yoksa silinebilir
        const soruSilinebilir = soranBenim && soru.Cevaps.every(c => c.kullaniciId === soru.kullaniciId);

        const ders = await Ders.findByPk(soru.dersId, { raw: true });
        const dersSoruSayisi = await Soru.count({ where: { dersId: soru.dersId } });

        res.render("soru", {
            title: soru.baslik,
            soru: {
                id: soru.id,
                baslik: soru.baslik,
                slug: soru.slug,
                icerik: soru.icerik,
                tarih: soru.tarih,
                dersId: soru.dersId,
                enIyiCevapId: soru.enIyiCevapId,
                soran: soru.Kullanici ? soru.Kullanici.ad : "",   // sayfa bunu kullanıyordu ama gönderilmiyordu
                ders: ders
            },
            soran: kisiOzeti(soru.Kullanici),
            ders: ders,
            dersNotSayisi: ders ? await Not.count({ where: { dersId: ders.id, durum: "onaylandi" } }) : 0,
            dersSoruSayisi: dersSoruSayisi,
            cevaplar: [...enIyi, ...digerleri],
            soranBenim: soranBenim,
            soruSilinebilir: soruSilinebilir,
            mesaj: MESAJLAR[req.query.durum] || null
        });
    } catch (err) {
        next(err);
    }
};

// ===== SORU SOR FORMU: GET /soru-sor =====
exports.soruSorSayfasi = async (req, res, next) => {
    try {
        res.render("soru-sor", {
            title: "Soru sor",
            dersler: await dersleriGetir(),
            hata: null,
            eski: { dersSlug: req.query.ders || "" }
        });
    } catch (err) {
        next(err);
    }
};

// ===== SORU KAYDET: POST /soru-sor =====
exports.soruSor = async (req, res, next) => {
    try {
        const dersSlug = req.body.ders || "";
        const baslik = (req.body.baslik || "").trim();
        const icerik = (req.body.icerik || "").trim();
        const dersler = await dersleriGetir();
        const ders = dersler.find(d => d.slug === dersSlug);

        if (!ders || !baslik || !icerik) {
            return res.render("soru-sor", {
                title: "Soru sor",
                dersler: dersler,
                hata: "Ders, başlık ve açıklama alanlarının hepsini doldur.",
                eski: { dersSlug, baslik, icerik }
            });
        }

        const mevcutSluglar = (await Soru.findAll({ attributes: ["slug"] })).map(s => s.slug);

        const yeniSoru = await Soru.create({
            baslik: baslik,
            slug: slugUret(baslik, mevcutSluglar),
            icerik: icerik,
            dersId: ders.id,
            tarih: bugun(),
            enIyiCevapId: null,
            kullaniciId: req.session.kullanici.id
        });

        await puanVer(req.session.kullanici.ad, 1, `Soru sordun: ${baslik}`);   // Ödül: soru sormak +1
        res.redirect(`/soru/${yeniSoru.slug}?durum=soru`);
    } catch (err) {
        next(err);
    }
};

// ===== CEVAP YAZ: POST /soru/:slug/cevap =====
exports.cevapYaz = async (req, res, next) => {
    try {
        const soru = await Soru.findOne({ where: { slug: req.params.slug } });
        if (!soru) return bulunamadi(res);

        const icerik = (req.body.icerik || "").trim();
        if (!icerik) return res.redirect(`/soru/${soru.slug}`);

        const yeniCevap = await Cevap.create({
            soruId: soru.id,
            icerik: icerik,
            tarih: bugun(),
            kullaniciId: req.session.kullanici.id
        });

        // Ödül: cevap yazmak +5 (kendi sorusunu cevaplayan puan almaz)
        const kendiSorusu = req.session.kullanici.id === soru.kullaniciId;
        if (!kendiSorusu) {
            await puanVer(req.session.kullanici.ad, 5, `Cevap yazdın: ${soru.baslik}`);
        }

        res.redirect(`/soru/${soru.slug}?durum=${kendiSorusu ? "cevapKendi" : "cevap"}#cevap-${yeniCevap.id}`);
    } catch (err) {
        next(err);
    }
};

// ===== EN İYİ CEVABI SEÇ: POST /soru/:slug/en-iyi/:cevapId =====
exports.enIyiSec = async (req, res, next) => {
    try {
        const soru = await Soru.findOne({ where: { slug: req.params.slug } });
        if (!soru) return bulunamadi(res);

        // Sadece soruyu soran kişi seçebilir
        if (req.session.kullanici.id !== soru.kullaniciId) {
            return res.status(403).render("403", {
                title: "Yetkin yok",
                mesaj: "En iyi cevabı sadece soruyu soran kişi seçebilir."
            });
        }

        const cevap = await Cevap.findOne({
            where: { id: Number(req.params.cevapId), soruId: soru.id },
            include: [{ model: Kullanici, attributes: ["ad"] }]
        });
        if (!cevap) return res.redirect(`/soru/${soru.slug}`);

        // Kendi cevabını seçemez, zaten seçili olanı tekrar seçmenin anlamı yok
        if (cevap.kullaniciId === soru.kullaniciId || soru.enIyiCevapId === cevap.id) {
            return res.redirect(`/soru/${soru.slug}`);
        }

        // Daha önce seçilen cevabın sahibinden 15 puanı geri al
        if (soru.enIyiCevapId) {
            const eskiCevap = await Cevap.findByPk(soru.enIyiCevapId, {
                include: [{ model: Kullanici, attributes: ["ad"] }]
            });
            if (eskiCevap && eskiCevap.Kullanici) {
                await puanVer(eskiCevap.Kullanici.ad, -15, "En iyi cevap seçimi değişti");
            }
        }

        soru.enIyiCevapId = cevap.id;
        await soru.save();
        await puanVer(cevap.Kullanici.ad, 15, `Cevabın en iyi seçildi: ${soru.baslik}`);   // Ödül: en iyi cevap +15

        res.redirect(`/soru/${soru.slug}`);
    } catch (err) {
        next(err);
    }
};

// ===== KENDİ CEVABINI SİL: POST /cevap/:id/sil =====
// Kazanılan puan geri alınır; yoksa biri cevap yazıp silerek sonsuz puan toplayabilirdi.
exports.cevapSil = async (req, res, next) => {
    try {
        const cevap = await Cevap.findByPk(Number(req.params.id), { include: [{ model: Soru }] });
        if (!cevap || !cevap.Soru) return bulunamadi(res);

        const ben = req.session.kullanici;
        if (cevap.kullaniciId !== ben.id) {
            return res.status(403).render("403", { title: "Yetkin yok", mesaj: "Sadece kendi cevabını silebilirsin." });
        }

        const soru = cevap.Soru;

        // En iyi cevap seçilmişse: seçim kalkar, 15 puan geri alınır
        if (soru.enIyiCevapId === cevap.id) {
            soru.enIyiCevapId = null;
            await soru.save();
            await puanVer(ben.ad, -15, `En iyi cevabını sildin: ${soru.baslik}`);
        }
        // Başkasının sorusuna yazılmışsa +5 puan almıştı: geri alınır
        if (soru.kullaniciId !== ben.id) {
            await puanVer(ben.ad, -5, `Cevabını sildin: ${soru.baslik}`);
        }

        await cevap.destroy();
        res.redirect(`/soru/${soru.slug}?durum=cevapSilindi`);
    } catch (err) {
        next(err);
    }
};

// ===== KENDİ SORUNU SİL: POST /soru/:slug/sil =====
// Başkaları cevap yazdıysa silinemez (onların emeği de giderdi). +1 puan geri alınır.
exports.soruSil = async (req, res, next) => {
    try {
        const soru = await Soru.findOne({ where: { slug: req.params.slug }, include: [{ model: Cevap }] });
        if (!soru) return bulunamadi(res);

        const ben = req.session.kullanici;
        if (soru.kullaniciId !== ben.id) {
            return res.status(403).render("403", { title: "Yetkin yok", mesaj: "Sadece kendi sorunu silebilirsin." });
        }
        if (soru.Cevaps.some(c => c.kullaniciId !== ben.id)) {
            return res.redirect(`/soru/${soru.slug}?durum=soruSilinemez`);
        }

        const baslik = soru.baslik;
        await Cevap.destroy({ where: { soruId: soru.id } });   // varsa kendi yazdığı cevaplar
        await soru.destroy();
        await puanVer(ben.ad, -1, `Sorunu sildin: ${baslik}`);

        res.redirect("/sorular");
    } catch (err) {
        next(err);
    }
};
