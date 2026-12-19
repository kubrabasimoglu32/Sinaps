const express = require("express");
const path = require("path");
const session = require("express-session");
const cookieParser = require("cookie-parser");
const { baglantiTest } = require("./config/database");
baglantiTest();
const { sequelize } = require("./config/database");
require("./models/iliskiler");

const baslangicVerisiEkle = require("./models/seed");

sequelize.sync()
    .then(() => baslangicVerisiEkle())
    .then(() => baslangicVerisiEkle.kullaniciSluglari())   // profil adresleri (slug) için
    .then(() => console.log("Tablolar hazır."))
    .catch((err) => console.error("Tablo hatası:", err.message));
    
const app = express();

// ===== AYARLAR =====
app.set("view engine", "ejs");

// ===== 1. STATİK DOSYALAR VE FORM VERİSİ =====
app.use("/static", express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));

// ===== 2. OTURUM (SESSION) VE ÇEREZLER =====
// Gizli anahtar .env dosyasında (kodda açıkça yazmıyoruz, GitHub'a gitmiyor)
const GIZLI_ANAHTAR = process.env.OTURUM_ANAHTARI;
if (!GIZLI_ANAHTAR) console.warn("UYARI: .env dosyasında OTURUM_ANAHTARI yok!");

// cookie-parser: çerezleri okur; aynı anahtarla imzalı çerezleri doğrular ("beni hatırla" için)
app.use(cookieParser(GIZLI_ANAHTAR));

app.use(session({
    secret: GIZLI_ANAHTAR,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax" }   // süre yok: tarayıcı kapanınca biter ("beni hatırla" yoksa)
}));

// "Beni hatırla" çerezi varsa ve oturum yoksa oturumu yeniden aç
const { hatirlaMiddleware } = require("./middleware/hatirla");
app.use(hatirlaMiddleware);

// ===== 3. ZİYARETÇİ SAYACI VE ÇEVRİMİÇİ =====
const { sayacMiddleware } = require("./middleware/sayac");
app.use(sayacMiddleware);

// ===== 4. KULLANICI VE CSRF KODUNU SAYFALARA GÖNDER =====
app.use(require("./middleware/locals"));

// ===== 5. CSRF KORUMASI =====
const { csrfKoruma } = require("./middleware/csrf");
app.use(csrfKoruma);

// ===== 6. ROUTES (yeni router eklerken HEP buraya ekle) =====
const siteRouter = require("./routes/site");
const authRouter = require("./routes/auth");
const soruRouter = require("./routes/soru");
const profilRouter = require("./routes/profil");
const adminRouter = require("./routes/admin");
const notRouter = require("./routes/not");

app.use("/", siteRouter);
app.use("/", authRouter);
app.use("/", soruRouter);
app.use("/", profilRouter);
app.use("/", notRouter);
app.use("/admin", adminRouter);

// ===== 7. 404 =====
app.use((req, res) => {
    res.status(404).render("404", { title: "Sayfa bulunamadı" });
});

// ===== 8. HATA YAKALAYICI =====
app.use((err, req, res, next) => {
    if (err.code === "EBADCSRFTOKEN") {
        return res.status(403).render("403", {
            title: "Geçersiz istek",
            mesaj: "Güvenlik doğrulaması başarısız oldu. Sayfayı yenileyip tekrar dene."
        });
    }
    console.error(err);
    res.status(500).send("Sunucuda bir hata oluştu.");
});

// ===== SUNUCU =====
app.listen(3000, () => {
    console.log("🚀 Sunucu çalışıyor: http://localhost:3000");
});