const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const { Op } = require("sequelize");
const { Kullanici, Bolum, Soru, Cevap, Not, Indirme, PuanHareketi, Duyuru, Afis } = require("../models/iliskiler");
const { sequelize } = require("../config/database");
const { notDosyasiSil } = require("../helpers/notDosyasi");
const { CEREZ_ADI } = require("../middleware/hatirla");
const { SINIFLAR } = require("../helpers/sinif");

const MESAJLAR = {
    bilgi:          { tur: "success", metin: "Bölüm ve sınıf bilgilerin güncellendi." },
    bilgiHata:      { tur: "danger",  metin: "Geçerli bir bölüm ve sınıf seç." },
    sifre:          { tur: "success", metin: "Şifren değiştirildi." },
    sifreYanlis:    { tur: "danger",  metin: "Mevcut şifren yanlış." },
    sifreKisa:      { tur: "danger",  metin: "Yeni şifre en az 6 karakter olmalı." },
    sifreUyusmuyor: { tur: "danger",  metin: "Yeni şifreler birbiriyle uyuşmuyor." },
    sifreAyni:      { tur: "danger",  metin: "Yeni şifre eskisiyle aynı olamaz." },
    foto:           { tur: "success", metin: "Profil fotoğrafın güncellendi." },
    fotoKaldirildi: { tur: "success", metin: "Profil fotoğrafın kaldırıldı." },
    fotoYok:        { tur: "danger",  metin: "Önce bir fotoğraf seç." },
    fotoTur:        { tur: "danger",  metin: "Sadece JPG veya PNG yükleyebilirsin." },
    fotoBoyut:      { tur: "danger",  metin: "Fotoğraf en fazla 2 MB olabilir." },
    fotoHata:       { tur: "danger",  metin: "Fotoğraf yüklenemedi, tekrar dene." },
    hesapSifre:     { tur: "danger",  metin: "Hesabını silmek için şifreni doğru yazmalısın." },
    hesapKurucu:    { tur: "danger",  metin: "Kurucu hesabı silinemez, yoksa site sahipsiz kalır." }
};

const geriDon = (res, durum) => res.redirect(`/profil/ayarlar?durum=${durum}`);

// "/static/uploads/profil/123.jpg" dosyasını diskten siler
const dosyaSil = (adres) => {
    if (!adres) return;
    const dosyaYolu = path.join(__dirname, "..", "public", adres.replace("/static/", ""));
    fs.unlink(dosyaYolu, () => {});   // dosya zaten yoksa hatayı görmezden gel
};

// GET /profil/ayarlar
exports.sayfa = async (req, res, next) => {
    try {
        const ben = await Kullanici.findByPk(req.session.kullanici.id);
        res.render("ayarlar", {
            title: "Ayarlar",
            ben: {
                ad: ben.ad,
                email: ben.email,
                bolumId: ben.bolumId,
                sinif: ben.sinif,
                profilFoto: ben.profilFoto || null,
                kurucu: !!ben.kurucu
            },
            bolumler: await Bolum.findAll({ order: [["ad", "ASC"]], raw: true }),
            siniflar: SINIFLAR,
            mesaj: MESAJLAR[req.query.durum] || null
        });
    } catch (err) {
        next(err);
    }
};

// POST /profil/ayarlar/bilgiler
exports.bilgiGuncelle = async (req, res, next) => {
    try {
        const bolumId = Number(req.body.bolum);
        const sinif = Number(req.body.sinif);

        if (!(await Bolum.findByPk(bolumId)) || !SINIFLAR.some(s => s.deger === sinif)) {
            return geriDon(res, "bilgiHata");
        }

        await Kullanici.update(
            { bolumId: bolumId, sinif: sinif },
            { where: { id: req.session.kullanici.id } }
        );
        geriDon(res, "bilgi");
    } catch (err) {
        next(err);
    }
};

// POST /profil/ayarlar/sifre
exports.sifreDegistir = async (req, res, next) => {
    try {
        const mevcut = req.body.mevcutSifre || "";
        const yeni = req.body.yeniSifre || "";
        const yeniTekrar = req.body.yeniSifreTekrar || "";
        const ben = await Kullanici.findByPk(req.session.kullanici.id);

        if (!(await bcrypt.compare(mevcut, ben.sifre))) return geriDon(res, "sifreYanlis");
        if (yeni.length < 6) return geriDon(res, "sifreKisa");
        if (yeni !== yeniTekrar) return geriDon(res, "sifreUyusmuyor");
        if (await bcrypt.compare(yeni, ben.sifre)) return geriDon(res, "sifreAyni");

        ben.sifre = yeni;   // düz şifre: modeldeki beforeSave hook'u hash'liyor
        await ben.save();
        geriDon(res, "sifre");
    } catch (err) {
        next(err);
    }
};

// POST /profil/ayarlar/foto  (önce resimYukleyici çalışır)
exports.fotoYukle = async (req, res, next) => {
    try {
        if (req.yuklemeHatasi === "tur") return geriDon(res, "fotoTur");
        if (req.yuklemeHatasi === "boyut") return geriDon(res, "fotoBoyut");
        if (req.yuklemeHatasi) return geriDon(res, "fotoHata");
        if (!req.file) return geriDon(res, "fotoYok");

        const ben = await Kullanici.findByPk(req.session.kullanici.id);
        dosyaSil(ben.profilFoto);   // eski fotoğrafı diskten sil
        ben.profilFoto = `/static/uploads/profil/${req.file.filename}`;
        await ben.save();
        geriDon(res, "foto");
    } catch (err) {
        next(err);
    }
};

// POST /profil/ayarlar/foto/kaldir
exports.fotoKaldir = async (req, res, next) => {
    try {
        const ben = await Kullanici.findByPk(req.session.kullanici.id);
        dosyaSil(ben.profilFoto);
        ben.profilFoto = null;
        await ben.save();
        geriDon(res, "fotoKaldirildi");
    } catch (err) {
        next(err);
    }
};

// ===== HESABI SİL: POST /profil/ayarlar/hesap-sil =====
// Şifre doğrulanır. Kişinin soruları, cevapları, notları (dosyalarıyla), puan geçmişi, indirme kayıtları
// ve profil fotoğrafı silinir. Yazdığı duyurular ve afişler kalır ("Silinmiş kullanıcı" görünür).
exports.hesapSil = async (req, res, next) => {
    try {
        const ben = await Kullanici.findByPk(req.session.kullanici.id);
        if (!ben) return res.redirect("/");

        if (ben.kurucu) return geriDon(res, "hesapKurucu");
        if (!(await bcrypt.compare(req.body.sifre || "", ben.sifre))) return geriDon(res, "hesapSifre");

        const notlar = await Not.findAll({ where: { kullaniciId: ben.id }, attributes: ["id", "dosya"], raw: true });
        const notIdleri = notlar.map(n => n.id);
        const soruIdleri = (await Soru.findAll({ where: { kullaniciId: ben.id }, attributes: ["id"], raw: true })).map(s => s.id);
        const cevapIdleri = (await Cevap.findAll({ where: { kullaniciId: ben.id }, attributes: ["id"], raw: true })).map(c => c.id);

        // Hepsi tek transaction içinde: bir adım başarısız olursa hiçbir şey silinmez
        await sequelize.transaction(async (t) => {
            const islem = { transaction: t };

            // Başkalarının sorularında "en iyi cevap" olarak seçilmiş cevapları varsa seçim kalkar
            if (cevapIdleri.length) {
                await Soru.update({ enIyiCevapId: null }, { where: { enIyiCevapId: cevapIdleri }, ...islem });
            }
            // İndirme kayıtları: kendi indirdikleri ve başkalarının onun notlarını indirmesi
            await Indirme.destroy({ where: { [Op.or]: [{ kullaniciId: ben.id }, ...(notIdleri.length ? [{ notId: notIdleri }] : [])] }, ...islem });
            await Not.destroy({ where: { kullaniciId: ben.id }, ...islem });
            // Cevaplar: kendi yazdıkları ve onun sorularına yazılanlar (soru silinince onlar da gider)
            await Cevap.destroy({ where: { [Op.or]: [{ kullaniciId: ben.id }, ...(soruIdleri.length ? [{ soruId: soruIdleri }] : [])] }, ...islem });
            await Soru.destroy({ where: { kullaniciId: ben.id }, ...islem });
            await PuanHareketi.destroy({ where: { kullaniciId: ben.id }, ...islem });
            // Duyuru ve afişler kalır, yazar bilgisi boşalır
            await Duyuru.update({ kullaniciId: null }, { where: { kullaniciId: ben.id }, ...islem });
            await Afis.update({ kullaniciId: null }, { where: { kullaniciId: ben.id }, ...islem });
            await ben.destroy(islem);
        });

        // Veritabanından silindikten sonra dosyalar
        await Promise.all(notlar.map(n => notDosyasiSil(n.dosya)));
        dosyaSil(ben.profilFoto);

        // Oturum ve çerezler temizlenir
        req.session.destroy(() => {
            res.clearCookie("connect.sid");
            res.clearCookie(CEREZ_ADI);
            res.redirect("/");
        });
    } catch (err) {
        next(err);
    }
};
