const fs = require("fs");
const path = require("path");
const { Afis, Kullanici } = require("../models/iliskiler");
const { turTemizle, turleriListele } = require("../helpers/afisTur");

const MESAJLAR = {
    eklendi:     { tur: "success", metin: "Afiş eklendi." },
    guncellendi: { tur: "success", metin: "Afiş güncellendi." },
    silindi:     { tur: "success", metin: "Afiş silindi." },
    eksik:       { tur: "danger",  metin: "Başlık, tür ve tarih zorunlu." },
    resimYok:    { tur: "danger",  metin: "Afiş için bir resim seç." },
    tur:         { tur: "danger",  metin: "Sadece JPG veya PNG yükleyebilirsin." },
    boyut:       { tur: "danger",  metin: "Resim en fazla 2 MB olabilir." },
    hata:        { tur: "danger",  metin: "Resim yüklenemedi, tekrar dene." },
    bulunamadi:  { tur: "danger",  metin: "Afiş bulunamadı." }
};

// Multer'ın hatasını kısa bir anahtara çevirir
const yuklemeDurumu = (req) => {
    if (req.yuklemeHatasi === "tur") return "tur";
    if (req.yuklemeHatasi === "boyut") return "boyut";
    if (req.yuklemeHatasi) return "hata";
    return null;
};

const resimAdresi = (dosya) => `/static/uploads/galeri/${dosya.filename}`;

// "/static/uploads/galeri/123.jpg" dosyasını diskten siler
const dosyaSil = (adres) => {
    if (!adres) return;
    fs.unlink(path.join(__dirname, "..", "public", adres.replace("/static/", "")), () => {});
};

// Afişin türlerini öneri listesi için getirir (formdaki datalist)
const mevcutTurler = async () => turleriListele(await Afis.findAll({ attributes: ["tur"], raw: true }));

// Formdan gelen alanları okur
const formBilgisi = (req) => ({
    baslik: (req.body.baslik || "").trim(),
    tur: turTemizle(req.body.tur),
    tarih: req.body.tarih,
    aciklama: (req.body.aciklama || "").trim()
});

// GET /admin/galeri
exports.liste = async (req, res, next) => {
    try {
        const kayitlar = await Afis.findAll({
            include: [{ model: Kullanici, as: "ekleyenKisi", attributes: ["ad"] }],
            order: [["tarih", "DESC"], ["id", "DESC"]]
        });
        const liste = kayitlar.map(a => ({
            id: a.id,
            baslik: a.baslik,
            tur: a.tur,
            tarih: a.tarih,
            aciklama: a.aciklama,
            dosya: a.dosya,
            ekleyen: a.ekleyenKisi ? a.ekleyenKisi.ad : "Silinmiş kullanıcı"
        }));

        res.render("admin/galeri", {
            title: "Galeri yönetimi",
            aktif: "galeri",
            afisler: liste,
            mesaj: MESAJLAR[req.query.durum] || null
        });
    } catch (err) {
        next(err);
    }
};

// GET /admin/galeri/ekle
exports.yeniFormu = async (req, res, next) => {
    try {
        res.render("admin/afis-form", {
            title: "Yeni afiş",
            aktif: "galeri",
            afis: null,
            turler: await mevcutTurler(),
            action: "/admin/galeri/ekle",
            mesaj: MESAJLAR[req.query.durum] || null
        });
    } catch (err) {
        next(err);
    }
};

// POST /admin/galeri/ekle  (önce resimYukleyici çalışır)
exports.ekle = async (req, res, next) => {
    try {
        const hata = yuklemeDurumu(req);
        if (hata) return res.redirect(`/admin/galeri/ekle?durum=${hata}`);
        if (!req.file) return res.redirect("/admin/galeri/ekle?durum=resimYok");

        const bilgi = formBilgisi(req);
        if (!bilgi.baslik || !bilgi.tur || !bilgi.tarih) {
            dosyaSil(resimAdresi(req.file));   // kaydetmediğimiz resmi diskten temizle
            return res.redirect("/admin/galeri/ekle?durum=eksik");
        }

        await Afis.create({
            ...bilgi,
            dosya: resimAdresi(req.file),
            kullaniciId: req.session.kullanici.id
        });
        res.redirect("/admin/galeri?durum=eklendi");
    } catch (err) {
        if (req.file) dosyaSil(resimAdresi(req.file));   // kayıt başarısızsa resim boşuna kalmasın
        next(err);
    }
};

// GET /admin/galeri/:id/duzenle
exports.duzenleFormu = async (req, res, next) => {
    try {
        const afis = await Afis.findByPk(Number(req.params.id), { raw: true });
        if (!afis) return res.redirect("/admin/galeri?durum=bulunamadi");

        res.render("admin/afis-form", {
            title: "Afişi düzenle",
            aktif: "galeri",
            afis: afis,
            turler: await mevcutTurler(),
            action: `/admin/galeri/${afis.id}/duzenle`,
            mesaj: MESAJLAR[req.query.durum] || null
        });
    } catch (err) {
        next(err);
    }
};

// POST /admin/galeri/:id/duzenle  (önce resimYukleyici çalışır, resim seçmek zorunlu değil)
exports.guncelle = async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const afis = await Afis.findByPk(id);

        if (!afis) {
            if (req.file) dosyaSil(resimAdresi(req.file));
            return res.redirect("/admin/galeri?durum=bulunamadi");
        }

        const hata = yuklemeDurumu(req);
        const bilgi = formBilgisi(req);

        if (hata || !bilgi.baslik || !bilgi.tur || !bilgi.tarih) {
            if (req.file) dosyaSil(resimAdresi(req.file));
            return res.redirect(`/admin/galeri/${id}/duzenle?durum=${hata || "eksik"}`);
        }

        const eskiResim = afis.dosya;
        Object.assign(afis, bilgi);
        if (req.file) afis.dosya = resimAdresi(req.file);
        await afis.save();

        // Yeni resim geldiyse eskisini, kayıt başarılı olduktan sonra sil
        if (req.file) dosyaSil(eskiResim);

        res.redirect("/admin/galeri?durum=guncellendi");
    } catch (err) {
        if (req.file) dosyaSil(resimAdresi(req.file));
        next(err);
    }
};

// POST /admin/galeri/:id/sil (sadece admin, route dosyasında korunuyor)
exports.sil = async (req, res, next) => {
    try {
        const afis = await Afis.findByPk(Number(req.params.id));
        if (!afis) return res.redirect("/admin/galeri?durum=bulunamadi");

        const resim = afis.dosya;
        await afis.destroy();
        dosyaSil(resim);
        res.redirect("/admin/galeri?durum=silindi");
    } catch (err) {
        next(err);
    }
};
