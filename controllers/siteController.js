const { Kullanici, Soru, Bolum, Ders, Duyuru, Not, Afis } = require("../models/iliskiler");
const { ONAYLI, notOzetleri } = require("../helpers/notListesi");
const { Op } = require("sequelize");
const { soruOzetleri } = require("../helpers/soruListesi");
const seviyeBul = require("../helpers/seviye");
const { hakDurumu, ucretsizMi } = require("../helpers/indirmeHakki");

// Not sayfasındaki indirme mesajları (?durum=...)
const INDIRME_MESAJLARI = {
    hakYok:   { tur: "danger", metin: "İndirme hakkın bitti. Not yükleyip onaylatarak hak kazanabilirsin." },
    dosyaYok: { tur: "danger", metin: "Bu notun dosyası bulunamadı." }
};

// ===================================================
// YARDIMCI FONKSİYONLAR (her zaman en üstte dursun)
// ===================================================

// Bölümleri ve dersleri veritabanından düz nesne olarak getirir ({ id, ad, slug, ... })
const bolumleriGetir = () => Bolum.findAll({ order: [["id", "ASC"]], raw: true });
const dersleriGetir = () => Ders.findAll({ order: [["id", "ASC"]], raw: true });

// Yayındaki notların sadece ders numaraları (ders/bölüm başına not saymak için)
const notDersleri = async () =>
    (await Not.findAll({ where: ONAYLI, attributes: ["dersId"], raw: true })).map(n => n.dersId);

// Bir bölümün ders ve not sayısını hesaplar
//   notDersIdleri: yayındaki her notun ders numarası
const bolumOzeti = (bolum, dersler, notDersIdleri) => {
    const bolumunDersleri = dersler.filter(d => d.bolumId === bolum.id);
    const dersIdleri = bolumunDersleri.map(d => d.id);
    const notSayisi = notDersIdleri.filter(id => dersIdleri.includes(id)).length;
    return { ...bolum, dersSayisi: bolumunDersleri.length, notSayisi: notSayisi };
};

// 404 sayfasını gösterir
const bulunamadi = (res) => res.status(404).render("404", { title: "Sayfa bulunamadı" });

// Duyuruları yeniden eskiye, yazar adıyla birlikte getirir
//   kosul: hangi duyurular, limit: en fazla kaç tane
const yeniDuyurular = async (kosul = {}, limit) => {
    const kayitlar = await Duyuru.findAll({
        where: kosul,
        include: [{ model: Kullanici, attributes: ["ad"] }],
        order: [["tarih", "DESC"], ["id", "DESC"]],
        limit: limit
    });
    return kayitlar.map(d => ({
        id: d.id,
        baslik: d.baslik,
        slug: d.slug,
        tarih: d.tarih,
        icerik: d.icerik,
        yazar: d.Kullanici ? d.Kullanici.ad : "Silinmiş kullanıcı"
    }));
};

// ===================================================
// SAYFALAR
// ===================================================

// ===== ANA SAYFA =====
exports.anasayfa = async (req, res, next) => {
    try {
        const bolumler = await bolumleriGetir();
        const dersler = await dersleriGetir();
        const notIdleri = await notDersleri();

        // Liderler ve sorular artık veritabanından
        const liderler = await Kullanici.findAll({
            attributes: ["ad", "slug", "puan"],
            order: [["puan", "DESC"]],
            limit: 5
        });

        // Slider: tarihi geçmemiş, resmi olan afişler (en yakın etkinlik önce, en fazla 6)
        const bugun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
        const yaklasanAfisler = await Afis.findAll({
            where: { tarih: { [Op.gte]: bugun }, dosya: { [Op.ne]: null } },
            order: [["tarih", "ASC"]],
            limit: 6,
            raw: true
        });

        res.render("index", {
            title: "Ana Sayfa",
            afisler: yaklasanAfisler,
            bolumler: bolumler.map(b => bolumOzeti(b, dersler, notIdleri)),
            notlar: await notOzetleri(ONAYLI),          // yayındaki notlar, en yeni önce
            liderler: liderler,
            duyurular: await yeniDuyurular({}, 3),    // en yeni 3 duyuru
            sorular: await soruOzetleri({}, 5)        // en yeni 5 soru
        });
    } catch (err) {
        next(err);
    }
};

// ===== BÖLÜMLER LİSTESİ =====
exports.bolumler = async (req, res, next) => {
    try {
        const bolumler = await bolumleriGetir();
        const dersler = await dersleriGetir();
        const notIdleri = await notDersleri();
        res.render("bolumler", {
            title: "Bölümler",
            bolumler: bolumler.map(b => bolumOzeti(b, dersler, notIdleri))
        });
    } catch (err) {
        next(err);
    }
};

// ===== BÖLÜM DETAY: /bolum/:slug =====
exports.bolumDetay = async (req, res, next) => {
    try {
        const bolum = await Bolum.findOne({ where: { slug: req.params.slug }, raw: true });
        if (!bolum) return bulunamadi(res);
        const dersler = await Ders.findAll({ where: { bolumId: bolum.id }, order: [["id", "ASC"]], raw: true });

        // Her sorunun sadece ders numarasını al, derslere göre say
        const soruDersleri = (await Soru.findAll({ attributes: ["dersId"] })).map(s => s.dersId);
        const notIdleri = await notDersleri();

        const dersListesi = dersler
            .map(ders => ({
                ...ders,
                notSayisi: notIdleri.filter(id => id === ders.id).length,
                soruSayisi: soruDersleri.filter(id => id === ders.id).length
            }));

        res.render("bolum", { title: bolum.ad, bolum: bolum, dersler: dersListesi });
    } catch (err) {
        next(err);
    }
};

// ===== DERS DETAY: /ders/:slug =====
exports.dersDetay = async (req, res, next) => {
    try {
        const ders = await Ders.findOne({ where: { slug: req.params.slug }, raw: true });
        if (!ders) return bulunamadi(res);

        res.render("ders", {
            title: ders.ad,
            ders: ders,
            bolum: await Bolum.findByPk(ders.bolumId, { raw: true }),
            notlar: await notOzetleri({ ...ONAYLI, dersId: ders.id }),
            sorular: await soruOzetleri({ dersId: ders.id })
        });
    } catch (err) {
        next(err);
    }
};

// ===== NOT DETAY: /not/:slug =====
exports.notDetay = async (req, res, next) => {
    try {
        // Sadece onaylanmış notlar: beklemedeki not, adresi bilinse bile açılmaz
        const [not] = await notOzetleri({ ...ONAYLI, slug: req.params.slug }, 1);
        if (!not) return bulunamadi(res);

        // Breadcrumb için ders ve bölüm
        const ders = await Ders.findByPk(not.dersId, { raw: true });
        const bolum = ders ? await Bolum.findByPk(ders.bolumId, { raw: true }) : null;

        // Yükleyen kişi ve seviyesi (veritabanından)
        const kisi = await Kullanici.findOne({ where: { ad: not.yukleyen }, attributes: ["ad", "slug", "puan"] });
        const yukleyen = kisi
            ? { ad: kisi.ad, slug: kisi.slug, puan: kisi.puan, seviye: seviyeBul(kisi.puan) }
            : { ad: not.yukleyen, puan: 0, seviye: "" };

        // Aynı dersin diğer notları (bu not hariç)
        const digerNotlar = await notOzetleri({ ...ONAYLI, dersId: not.dersId, id: { [Op.ne]: not.id } });

        // İndirme hakkı: giriş yapmamışsa sadece "giriş yap" gösterilir
        const kullanici = req.session.kullanici;
        let hak = { girisli: false };
        if (kullanici) {
            hak = {
                girisli: true,
                ...(await hakDurumu(kullanici)),
                ucretsiz: await ucretsizMi(kullanici, not)   // kendi notu / daha önce indirmiş / admin
            };
        }

        res.render("not", {
            title: not.baslik,
            not: not,
            ders: ders,
            bolum: bolum,
            yukleyen: yukleyen,
            digerNotlar: digerNotlar,
            hak: hak,
            mesaj: INDIRME_MESAJLARI[req.query.durum] || null
        });
    } catch (err) {
        next(err);
    }
};

// ===== DUYURULAR LİSTESİ: /duyurular =====
exports.duyurular = async (req, res, next) => {
    try {
        res.render("duyurular", { title: "Duyurular", duyurular: await yeniDuyurular() });
    } catch (err) {
        next(err);
    }
};

// ===== DUYURU DETAY: /duyuru/:slug =====
exports.duyuruDetay = async (req, res, next) => {
    try {
        const [duyuru] = await yeniDuyurular({ slug: req.params.slug }, 1);
        if (!duyuru) return bulunamadi(res);

        // Kenar sütun için diğer duyurular (bu hariç, en yeni 3)
        const digerleri = await yeniDuyurular({ id: { [Op.ne]: duyuru.id } }, 3);

        res.render("duyuru", { title: duyuru.baslik, duyuru: duyuru, digerleri: digerleri });
    } catch (err) {
        next(err);
    }
};
