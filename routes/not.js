const express = require("express");
const router = express.Router();

const { girisGerekli } = require("../middleware/yetki");
const { notDosyalariniAl } = require("../middleware/notYukleme");
const notController = require("../controllers/notController");

// Not yükleme (sadece giriş yapmış kullanıcılar)
// girisGerekli dosyalardan ÖNCE: giriş yapmamış biri sunucuya dosya bile gönderemesin
router.get("/not-yukle", girisGerekli, notController.yuklemeSayfasi);
router.post("/not-yukle", girisGerekli, notDosyalariniAl, notController.yukle);

// İndirme
router.get("/not/:slug/indir", girisGerekli, notController.indirSayfasi);
router.post("/not/:slug/indir", girisGerekli, notController.indir);

module.exports = router;
