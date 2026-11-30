const slugify = require("slugify");
const { Op } = require("sequelize");
const { Bolum, Ders, Not, Soru, Cevap, Indirme, Kullanici } = require("../models/iliskiler");
const { sequelize } = require("../config/database");
const { notDosyasiSil } = require("../helpers/notDosyasi");
const slugUret = require("../helpers/slug");

const MESAJLAR = {
    bolumEklendi:   { tur: "success", metin: "Bölüm eklendi." },
    dersEklendi:    { tur: "success", metin: "Ders eklendi." },
    guncellendi:    { tur: "success", metin: "Değişiklik kaydedildi." },
    silindi:        { tur: "success", metin: "Silindi." },
    bos:            { tur: "danger",  metin: "Ad boş bırakılamaz." },
    bolumVar:       { tur: "danger",  metin: "Bu adda bir bölüm zaten var." },
    dersVar:        { tur: "danger",  metin: "Bu bölümde aynı adda bir ders zaten var." },
    bolumGecersiz:  { tur: "danger",  metin: "Geçerli bir bölüm seç." },
    bolumDolu:      { tur: "danger",  metin: "Bu bölümün dersleri ya da kayıtlı öğrencileri var. Önce dersleri başka bölüme taşı ya da sil." },
    bulunamadi:     { tur: "danger",  metin: "Kayıt bulunamadı." }
};

const geriDon = (res, durum) => res.redirect(`/admin/dersler?durum=${durum}`);
const adTemizle = (metin) => (metin || "").trim().replace(/\s+/g, " ").slice(0, 120);

// İki ad aynı mı? (büyük/küçük harf ve Türkçe karakter farkını yok saymak için slug'larını karşılaştırır)
const ayniAd = (a, b) => slugify(a, { lower: true, strict: true }) === slugify(b, { lower: true, strict: true });

// Tablodaki slug'lar (haricId verilirse o kaydın kendi slug'ı hariç)
const sluglar = async (Model, haricId) => {
    const kosul = haricId ? { id: { [Op.ne]: haricId } } : {};
    return (await Model.findAll({ where: kosul, attributes: ["slug"], raw: true })).map(k => k.slug);
};


// ===== LİSTE: GET /admin/dersler =====
exports.liste = async (req, res, next) => {
    try {
        const [bolumler, dersler, notlar, sorular, kullanicilar] = await Promise.all([
            Bolum.findAll({ order: [["ad", "ASC"]], raw: true }),
            Ders.findAll({ order: [["ad", "ASC"]], raw: true }),
            Not.findAll({ attributes: ["dersId"], raw: true }),           // onaylı + bekleyen
            Soru.findAll({ attributes: ["dersId"], raw: true }),
            Kullanici.findAll({ attributes: ["bolumId"], raw: true })
        ]);
        const say = (liste, alan, id) => liste.filter(x => x[alan] === id).length;

        const agac = bolumler.map(b => ({
            ...b,
            ogrenciSayisi: say(kullanicilar, "bolumId", b.id),
            dersler: dersler.filter(d => d.bolumId === b.id).map(d => ({
                ...d,
                notSayisi: say(notlar, "dersId", d.id),
                soruSayisi: say(sorular, "dersId", d.id)
            }))
        }));

        res.render("admin/dersler", {
            title: "Bölüm ve dersler",
            aktif: "dersler",
            bolumler: agac,
            mesaj: MESAJLAR[req.query.durum] || null
        });
    } catch (err) {
        next(err);
    }
};

// ===== BÖLÜM EKLE: POST /admin/bolumler/yeni =====
exports.bolumEkle = async (req, res, next) => {
    try {
        const ad = adTemizle(req.body.ad);
        if (!ad) return geriDon(res, "bos");

        const mevcut = await Bolum.findAll({ attributes: ["ad"], raw: true });
        if (mevcut.some(b => ayniAd(b.ad, ad))) return geriDon(res, "bolumVar");

        await Bolum.create({ ad: ad, slug: slugUret(ad, await sluglar(Bolum)) });
        geriDon(res, "bolumEklendi");
    } catch (err) {
        next(err);
    }
};

// ===== DERS EKLE: POST /admin/dersler/yeni =====
exports.dersEkle = async (req, res, next) => {
    try {
        const ad = adTemizle(req.body.ad);
        const bolumId = Number(req.body.bolum);
        if (!ad) return geriDon(res, "bos");
        if (!(await Bolum.findByPk(bolumId))) return geriDon(res, "bolumGecersiz");

        const ayniBolumde = await Ders.findAll({ where: { bolumId }, attributes: ["ad"], raw: true });
        if (ayniBolumde.some(d => ayniAd(d.ad, ad))) return geriDon(res, "dersVar");

        // Farklı bölümlerde aynı adlı ders olabilir: slug sonuna -2 eklenir
        await Ders.create({ ad: ad, bolumId: bolumId, slug: slugUret(ad, await sluglar(Ders)) });
        geriDon(res, "dersEklendi");
    } catch (err) {
        next(err);
    }
};

// ===== DÜZENLEME FORMU (bölüm ve ders için ortak) =====
const formuGoster = async (res, tip, kayit, hata = null) => {
    res.render("admin/bolum-ders-form", {
        title: tip === "bolum" ? "Bölümü düzenle" : "Dersi düzenle",
        aktif: "dersler",
        tip: tip,
        kayit: kayit,
        bolumler: tip === "ders" ? await Bolum.findAll({ order: [["ad", "ASC"]], raw: true }) : [],
        hata: hata
    });
};

// GET /admin/bolumler/:id/duzenle
exports.bolumDuzenleSayfasi = async (req, res, next) => {
    try {
        const bolum = await Bolum.findByPk(Number(req.params.id), { raw: true });
        if (!bolum) return geriDon(res, "bulunamadi");
        await formuGoster(res, "bolum", bolum);
    } catch (err) {
        next(err);
    }
};

// GET /admin/dersler/:id/duzenle
exports.dersDuzenleSayfasi = async (req, res, next) => {
    try {
        const ders = await Ders.findByPk(Number(req.params.id), { raw: true });
        if (!ders) return geriDon(res, "bulunamadi");
        await formuGoster(res, "ders", ders);
    } catch (err) {
        next(err);
    }
};

// ===== BÖLÜM GÜNCELLE: POST /admin/bolumler/:id/duzenle =====
exports.bolumGuncelle = async (req, res, next) => {
    try {
        const bolum = await Bolum.findByPk(Number(req.params.id));
        if (!bolum) return geriDon(res, "bulunamadi");

        const ad = adTemizle(req.body.ad);
        if (!ad) return formuGoster(res, "bolum", { ...bolum.get(), ad }, MESAJLAR.bos.metin);

        const digerleri = await Bolum.findAll({ where: { id: { [Op.ne]: bolum.id } }, attributes: ["ad"], raw: true });
        if (digerleri.some(b => ayniAd(b.ad, ad))) return formuGoster(res, "bolum", { ...bolum.get(), ad }, MESAJLAR.bolumVar.metin);

        // Ad değiştiyse adres (slug) da yenilenir
        if (ad !== bolum.ad) bolum.slug = slugUret(ad, await sluglar(Bolum, bolum.id));
        bolum.ad = ad;
        await bolum.save();
        geriDon(res, "guncellendi");
    } catch (err) {
        next(err);
    }
};

// ===== DERS GÜNCELLE: POST /admin/dersler/:id/duzenle =====
// Bölüm değiştirilerek ders başka bölüme taşınabilir
exports.dersGuncelle = async (req, res, next) => {
    try {
        const ders = await Ders.findByPk(Number(req.params.id));
        if (!ders) return geriDon(res, "bulunamadi");

        const ad = adTemizle(req.body.ad);
        const bolumId = Number(req.body.bolum);
        const formVerisi = { ...ders.get(), ad, bolumId };

        if (!ad) return formuGoster(res, "ders", formVerisi, MESAJLAR.bos.metin);
        if (!(await Bolum.findByPk(bolumId))) return formuGoster(res, "ders", formVerisi, MESAJLAR.bolumGecersiz.metin);

        const ayniBolumde = await Ders.findAll({ where: { bolumId, id: { [Op.ne]: ders.id } }, attributes: ["ad"], raw: true });
        if (ayniBolumde.some(d => ayniAd(d.ad, ad))) return formuGoster(res, "ders", formVerisi, MESAJLAR.dersVar.metin);

        if (ad !== ders.ad) ders.slug = slugUret(ad, await sluglar(Ders, ders.id));
        ders.ad = ad;
        ders.bolumId = bolumId;
        await ders.save();
        geriDon(res, "guncellendi");
    } catch (err) {
        next(err);
    }
};

// ===== BÖLÜM SİL: POST /admin/bolumler/:id/sil =====
// Dersi ya da öğrencisi olan bölüm silinmez (CASCADE dersleri ve notları da silerdi)
exports.bolumSil = async (req, res, next) => {
    try {
        const bolum = await Bolum.findByPk(Number(req.params.id));
        if (!bolum) return geriDon(res, "bulunamadi");

        const dersSayisi = await Ders.count({ where: { bolumId: bolum.id } });
        const ogrenciSayisi = await Kullanici.count({ where: { bolumId: bolum.id } });
        if (dersSayisi > 0 || ogrenciSayisi > 0) return geriDon(res, "bolumDolu");

        await bolum.destroy();
        geriDon(res, "silindi");
    } catch (err) {
        next(err);
    }
};

// ===== DERS SİLME: içindekilerle birlikte =====
// Dersin içinde ne var? (onay sayfasında gösterilir)
const dersIcerigi = async (dersId) => {
    const notlar = await Not.findAll({ where: { dersId }, attributes: ["id", "durum", "dosya"], raw: true });
    const sorular = await Soru.findAll({ where: { dersId }, attributes: ["id"], raw: true });
    const cevapSayisi = sorular.length
        ? await Cevap.count({ where: { soruId: sorular.map(s => s.id) } })
        : 0;
    return {
        notlar: notlar,
        soruIdleri: sorular.map(s => s.id),
        sayilar: {
            not: notlar.length,
            bekleyenNot: notlar.filter(n => n.durum === "beklemede").length,
            soru: sorular.length,
            cevap: cevapSayisi
        }
    };
};
const bosMu = (icerik) => icerik.sayilar.not === 0 && icerik.sayilar.soru === 0;

// Onay sayfasını gösterir
const silmeOnayi = (res, ders, icerik, hata = null) => res.render("admin/ders-sil", {
    title: "Dersi sil",
    aktif: "dersler",
    ders: ders,
    sayilar: icerik.sayilar,
    hata: hata
});

// ===== DERS SİLME ONAYI: GET /admin/dersler/:id/sil =====
exports.dersSilOnay = async (req, res, next) => {
    try {
        const ders = await Ders.findByPk(Number(req.params.id), { raw: true });
        if (!ders) return geriDon(res, "bulunamadi");
        silmeOnayi(res, ders, await dersIcerigi(ders.id));
    } catch (err) {
        next(err);
    }
};

// ===== DERS SİL: POST /admin/dersler/:id/sil =====
// Boş ders doğrudan silinir. İçinde not ya da soru varsa admin dersin adını yazarak onaylamalıdır.
// Silinenler: notlar (ve dosyaları), indirme kayıtları, sorular, cevaplar, ders.
// Puanlar geri alınmaz (öğrencinin emeği), puan geçmişi de kalır.
exports.dersSil = async (req, res, next) => {
    try {
        const ders = await Ders.findByPk(Number(req.params.id));
        if (!ders) return geriDon(res, "bulunamadi");

        const icerik = await dersIcerigi(ders.id);

        if (!bosMu(icerik) && (req.body.onay || "").trim() !== ders.ad) {
            return silmeOnayi(res, ders.get({ plain: true }), icerik, "Ders adını tam olarak yazmalısın (büyük/küçük harf dahil).");
        }

        // Hepsi tek bir "transaction" içinde: biri başarısız olursa hiçbiri silinmez
        await sequelize.transaction(async (t) => {
            const notIdleri = icerik.notlar.map(n => n.id);
            if (notIdleri.length) {
                await Indirme.destroy({ where: { notId: notIdleri }, transaction: t });
                await Not.destroy({ where: { id: notIdleri }, transaction: t });
            }
            if (icerik.soruIdleri.length) {
                await Soru.update({ enIyiCevapId: null }, { where: { id: icerik.soruIdleri }, transaction: t });
                await Cevap.destroy({ where: { soruId: icerik.soruIdleri }, transaction: t });
                await Soru.destroy({ where: { id: icerik.soruIdleri }, transaction: t });
            }
            await ders.destroy({ transaction: t });
        });

        // Veritabanı silme başarılı olduktan sonra dosyalar diskten silinir
        await Promise.all(icerik.notlar.map(n => notDosyasiSil(n.dosya)));

        geriDon(res, "silindi");
    } catch (err) {
        next(err);
    }
};
