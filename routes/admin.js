const express = require("express");
const router = express.Router();
const moderasyonController = require("../controllers/moderasyonController");
const kullaniciController = require("../controllers/kullaniciController");
const { resimYukleyici } = require("../middleware/yukleme");
const galeriAdmin = require("../controllers/adminGaleriController");

const { rolGerekli } = require("../middleware/yetki");
const { Not } = require("../models/iliskiler");
const adminController = require("../controllers/adminController");
const notController = require("../controllers/notController");
const adminDersController = require("../controllers/adminDersController");


// 1) Bu router'daki her sayfa için: sadece admin ve moderatör
router.use(rolGerekli("admin", "moderator"));

// 2) Menüdeki turuncu sayaç için bekleyen not sayısını her admin sayfasına gönder
router.use(async (req, res, next) => {
    try {
        res.locals.bekleyenSayisi = await Not.count({ where: { durum: "beklemede" } });
        next();
    } catch (err) {
        next(err);
    }
});

// 3) Sayfalar
router.get("/", adminController.genelBakis);
router.get("/notlar", adminController.notOnaylari);
router.post("/notlar/:id/onayla", adminController.notOnayla);
router.post("/notlar/:id/reddet", adminController.notReddet);
router.get("/notlar/:id/dosya", notController.dosyaIncele);   // onaylamadan önce dosyayı açıp bakmak için
router.get("/galeri", galeriAdmin.liste);
router.get("/galeri/ekle", galeriAdmin.yeniFormu);
router.post("/galeri/ekle", resimYukleyici("galeri", "afis"), galeriAdmin.ekle);
router.get("/galeri/:id/duzenle", galeriAdmin.duzenleFormu);
router.post("/galeri/:id/duzenle", resimYukleyici("galeri", "afis"), galeriAdmin.guncelle);


// Soru ve cevap moderasyonu (admin ve moderatör)

router.get("/sorular", moderasyonController.soruListesi);
router.get("/sorular/:id", moderasyonController.soruDetay);
router.post("/sorular/:id/sil", moderasyonController.soruSil);
router.post("/cevaplar/:id/sil", moderasyonController.cevapSil);


// ===== SADECE ADMİN =====

const sadeceAdmin = rolGerekli("admin");

router.get("/duyurular", sadeceAdmin, adminController.duyuruListesi);
router.get("/duyurular/yeni", sadeceAdmin, adminController.duyuruEkleSayfasi);
router.post("/duyurular/yeni", sadeceAdmin, adminController.duyuruEkle);
router.get("/duyurular/:id/duzenle", sadeceAdmin, adminController.duyuruDuzenleSayfasi);
router.post("/duyurular/:id/duzenle", sadeceAdmin, adminController.duyuruGuncelle);
router.post("/duyurular/:id/sil", sadeceAdmin, adminController.duyuruSil);
// Bölüm ve dersler
router.get("/dersler", sadeceAdmin, adminDersController.liste);
router.post("/bolumler/yeni", sadeceAdmin, adminDersController.bolumEkle);
router.get("/bolumler/:id/duzenle", sadeceAdmin, adminDersController.bolumDuzenleSayfasi);
router.post("/bolumler/:id/duzenle", sadeceAdmin, adminDersController.bolumGuncelle);
router.post("/bolumler/:id/sil", sadeceAdmin, adminDersController.bolumSil);
router.post("/dersler/yeni", sadeceAdmin, adminDersController.dersEkle);
router.get("/dersler/:id/duzenle", sadeceAdmin, adminDersController.dersDuzenleSayfasi);
router.post("/dersler/:id/duzenle", sadeceAdmin, adminDersController.dersGuncelle);
router.get("/dersler/:id/sil", sadeceAdmin, adminDersController.dersSilOnay);   // içi doluysa onay sayfası
router.post("/dersler/:id/sil", sadeceAdmin, adminDersController.dersSil);

router.get("/kullanicilar", sadeceAdmin, kullaniciController.liste);
router.post("/kullanicilar/:id/rol", sadeceAdmin, kullaniciController.rolDegistir);
router.post("/galeri/:id/sil", sadeceAdmin, galeriAdmin.sil);

module.exports = router;