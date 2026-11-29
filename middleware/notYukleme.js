const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Yüklenen dosyalar önce GEÇİCİ klasöre alınır; kontrol edilip işlendikten sonra silinir.
// public klasörünün DIŞINDA: tarayıcıdan doğrudan bir adresi yok.
const GECICI_KLASOR = path.join(__dirname, "..", "uploads", "gecici");
fs.mkdirSync(GECICI_KLASOR, { recursive: true });

const IZINLI_TURLER = ["application/pdf", "image/jpeg", "image/png"];
const MAKS_DOSYA_BOYUTU = 10 * 1024 * 1024;   // dosya başına 10 MB (fotoğraf sınırı controller'da: 5 MB)
const MAKS_DOSYA_SAYISI = 10;                 // en fazla 10 fotoğraf

const yukle = multer({
    storage: multer.diskStorage({
        destination: GECICI_KLASOR,
        // Kullanıcının verdiği adı kullanmıyoruz
        filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}`)
    }),
    limits: { fileSize: MAKS_DOSYA_BOYUTU, files: MAKS_DOSYA_SAYISI },
    // İlk kontrol: tarayıcının bildirdiği tür. Asıl kontrol dosyanın içeriğine bakılarak helpers/notDosyasi.js'te
    fileFilter: (req, file, cb) => {
        if (IZINLI_TURLER.includes(file.mimetype)) return cb(null, true);
        req.yuklemeHatasi = "tur";
        cb(null, false);
    }
}).array("dosya", MAKS_DOSYA_SAYISI);

// Multer'ın hatalarını yakalayıp controller'a kısa bir anahtar olarak iletir
exports.notDosyalariniAl = (req, res, next) => {
    yukle(req, res, (err) => {
        if (err) {
            if (err.code === "LIMIT_FILE_SIZE") req.yuklemeHatasi = "boyut";
            else if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") req.yuklemeHatasi = "sayi";
            else req.yuklemeHatasi = "hata";
        }
        next();
    });
};
