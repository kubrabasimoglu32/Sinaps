const fs = require("fs");
const { Not, Ders, Indirme } = require("../models/iliskiler");
const slugUret = require("../helpers/slug");
const { notDosyasiHazirla, geciciDosyalariSil, notDosyaYolu, notDosyasiSil } = require("../helpers/notDosyasi");
const { hakDurumu, ucretsizMi } = require("../helpers/indirmeHakki");
const { puanVer } = require("../helpers/puan");

// Formdaki tür seçenekleri (başka bir değer gelirse kabul edilmez)
const NOT_TURLERI = ["Ders notu", "Özet", "Çıkmış sorular", "Ödev çözümü"];

// Dosya sorunlarının kullanıcıya gösterilecek açıklamaları
const DOSYA_HATALARI = {
    tur:       "Sadece PDF, JPG veya PNG yükleyebilirsin.",
    boyut:     "Dosya en fazla 10 MB olabilir.",
    sayi:      "En fazla 10 fotoğraf yükleyebilirsin.",
    hata:      "Dosya yüklenemedi, tekrar dene.",
    yok:       "Bir PDF ya da en az bir fotoğraf seç.",
    icerik:    "Dosyanın içeriği PDF, JPG ya da PNG değil.",
    karisik:   "PDF'i tek başına yükle. Fotoğraflarla birlikte seçilemez.",
    bozuk:     "Dosya açılamadı, bozuk olabilir.",
    fotoBoyut: "Her fotoğraf en fazla 5 MB olabilir."
};

const today = () => new Date().toISOString().slice(0, 10);

// Yükleme formunu gösterir (hata varsa girilen bilgilerle birlikte)
// durum: "gonderildi" (onaya gitti) ya da "yayinda" (admin/moderatör yükledi, doğrudan yayında)
const formuGoster = async (res, hata, eski, durum = null) => {
    res.render("not-yukle", {
        title: "Not yükle",
        dersler: await Ders.findAll({ order: [["ad", "ASC"]], raw: true }),
        turler: NOT_TURLERI,
        hata: hata,
        eski: eski,
        durum: durum,
        notSlug: eski.notSlug || null
    });
};


// ===== YÜKLEME FORMU: GET /not-yukle =====
exports.yuklemeSayfasi = async (req, res, next) => {
    try {
        // Ders sayfasından gelindiyse o ders seçili gelsin: /not-yukle?ders=veri-yapilari
        const durum = ["gonderildi", "yayinda"].includes(req.query.durum) ? req.query.durum : null;
        await formuGoster(res, null, { dersSlug: req.query.ders || "", notSlug: req.query.not }, durum);
    } catch (err) {
        next(err);
    }
};

// ===== NOTU KAYDET: POST /not-yukle =====
// Önce middleware/notYukleme.js dosyaları geçici klasöre alır
exports.yukle = async (req, res, next) => {
    const dosyalar = req.files || [];
    const eski = {
        dersSlug: req.body.ders || "",
        baslik: (req.body.baslik || "").trim(),
        tur: req.body.tur || "",
        aciklama: (req.body.aciklama || "").trim()
    };
    let hazirDosya = null;

    try {
        // 1) Form alanları
        const ders = await Ders.findOne({ where: { slug: eski.dersSlug } });
        if (!ders || !eski.baslik || !NOT_TURLERI.includes(eski.tur)) {
            return await formuGoster(res, "Ders, başlık ve tür alanlarını doldur.", eski);
        }

        // 2) Dosya kontrolleri
        if (req.yuklemeHatasi) return await formuGoster(res, DOSYA_HATALARI[req.yuklemeHatasi], eski);
        if (dosyalar.length === 0) return await formuGoster(res, DOSYA_HATALARI.yok, eski);

        try {
            hazirDosya = await notDosyasiHazirla(dosyalar);
        } catch (err) {
            if (err.notHatasi) return await formuGoster(res, DOSYA_HATALARI[err.notHatasi], eski);
            throw err;
        }

        // 3) Kayıt: not "beklemede" olarak eklenir, moderatör onaylayınca yayına girer
        // Admin ve moderatörün notu onaya gitmez, doğrudan yayına girer (onu zaten onlar onaylıyor)
        const ben = req.session.kullanici;
        const yetkili = ben.rol === "admin" || ben.rol === "moderator";

        const mevcutSluglar = (await Not.findAll({ attributes: ["slug"], raw: true })).map(n => n.slug);
        const yeniNot = await Not.create({
            baslik: eski.baslik,
            slug: slugUret(eski.baslik, mevcutSluglar),
            aciklama: eski.aciklama,
            tur: eski.tur,
            dosyaTuru: hazirDosya.dosyaTuru,
            sayfaSayisi: hazirDosya.sayfaSayisi,
            tarih: today(),
            durum: yetkili ? "onaylandi" : "beklemede",
            dosya: hazirDosya.dosya,
            dersId: ders.id,
            kullaniciId: req.session.kullanici.id
        });

        if (yetkili) {
            // Normal öğrencideki gibi: +20 puan (indirme hakkı +3 kendiliğinden hesaplanır)
            await puanVer(ben.ad, 20, `Notun yayınlandı: ${yeniNot.baslik}`);
            return res.redirect(`/not-yukle?durum=yayinda&not=${encodeURIComponent(yeniNot.slug)}`);
        }
        res.redirect("/not-yukle?durum=gonderildi");
    } catch (err) {
        // Kayıt başarısız olduysa üretilen dosya diskte boşuna kalmasın
        if (hazirDosya) await notDosyasiSil(hazirDosya.dosya);
        next(err);
    } finally {
        await geciciDosyalariSil(dosyalar);
    }
};

// ===== İNDİR (GET): /not/:slug/indir =====
// Giriş yapmamış kişi önce girişe gider (girisGerekli), sonra not sayfasına geri döner.
// İndirme işi GET ile yapılmaz: hak harcayan bir işlem, başka bir siteden bir bağlantıyla
// tetiklenmesin diye CSRF korumalı POST formuyla yapılıyor.
exports.indirSayfasi = (req, res) => {
    res.redirect(`/not/${encodeURIComponent(req.params.slug)}`);
};

// ===== İNDİR (POST): /not/:slug/indir =====
exports.indir = async (req, res, next) => {
    try {
        const kullanici = req.session.kullanici;
        const geri = (durum) => res.redirect(`/not/${encodeURIComponent(req.params.slug)}?durum=${durum}`);

        // Sadece onaylanmış notlar indirilebilir
        const not = await Not.findOne({ where: { slug: req.params.slug, durum: "onaylandi" } });
        if (!not) return res.status(404).render("404", { title: "Sayfa bulunamadı" });

        const dosyaYolu = not.dosya ? notDosyaYolu(not.dosya) : null;
        if (!dosyaYolu || !fs.existsSync(dosyaYolu)) return geri("dosyaYok");

        // Hak kontrolü
        const ucretsiz = await ucretsizMi(kullanici, not);
        if (!ucretsiz) {
            const hak = await hakDurumu(kullanici);
            if (hak.kalan <= 0) return geri("hakYok");
        }

        // İlk indirmeyse kaydet ve notun indirme sayısını artır
        const [, yeniMi] = await Indirme.findOrCreate({
            where: { kullaniciId: kullanici.id, notId: not.id },
            defaults: { ucretli: !ucretsiz }
        });
        if (yeniMi) await not.increment("indirme");

        res.download(dosyaYolu, `${not.slug}.pdf`);
    } catch (err) {
        next(err);
    }
};

// ===== ADMİN İNCELEME: GET /admin/notlar/:id/dosya =====
// Admin ve moderatör, onaylamadan önce dosyayı tarayıcıda açıp bakar (hak harcanmaz, sayaç artmaz)
exports.dosyaIncele = async (req, res, next) => {
    try {
        const not = await Not.findByPk(Number(req.params.id));
        const dosyaYolu = not && not.dosya ? notDosyaYolu(not.dosya) : null;
        if (!dosyaYolu || !fs.existsSync(dosyaYolu)) {
            return res.status(404).render("404", { title: "Dosya bulunamadı" });
        }

        res.sendFile(dosyaYolu, {
            headers: { "Content-Disposition": `inline; filename="${not.slug}.pdf"` }   // indirmek yerine tarayıcıda aç
        });
    } catch (err) {
        next(err);
    }
};
