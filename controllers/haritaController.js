const { Soru, Bolum, Ders, Duyuru, Not } = require("../models/iliskiler");

// Site haritasında sadece yayındaki notlar
const yayindakiNotlar = (alanlar) => Not.findAll({ where: { durum: "onaylandi" }, attributes: alanlar, raw: true });

// Sabit sayfalar (xml: false olanlar arama motorlarına bildirilmez)
// Galeri modülü eklenince buraya da eklenecek
const sabitSayfalar = [
    { ad: "Ana Sayfa",   yol: "/" },
    { ad: "Bölümler",    yol: "/bolumler" },
    { ad: "Duyurular",   yol: "/duyurular" },
    { ad: "Soru-Cevap",  yol: "/sorular" },
    { ad: "Giriş yap",   yol: "/giris", xml: false },
    { ad: "Kayıt ol",    yol: "/kayit", xml: false }
];

// Sitenin tam adresini verir: http://localhost:3000 ya da deploy sonrası gerçek adres
const siteAdresi = (req) => `${req.protocol}://${req.get("host")}`;


// ===== SİTE HARİTASI SAYFASI: /site-haritasi =====
exports.sayfa = async (req, res, next) => {
    try {
    const bolumler = await Bolum.findAll({ order: [["id", "ASC"]], raw: true });
    const dersler = await Ders.findAll({ order: [["id", "ASC"]], raw: true });
    const notlar = await yayindakiNotlar(["slug", "baslik", "dersId"]);

    // Bölüm → ders → not ağacı
    const agac = bolumler.map(bolum => ({
        ...bolum,
        dersler: dersler
            .filter(d => d.bolumId === bolum.id)
            .map(ders => ({ ...ders, notlar: notlar.filter(n => n.dersId === ders.id) }))
    }));

    res.render("site-haritasi", {
        title: "Site haritası",
        sabitSayfalar: sabitSayfalar,
        agac: agac,
        duyurular: await Duyuru.findAll({ attributes: ["slug", "baslik", "tarih"], order: [["tarih", "DESC"]], raw: true }),
        sorular: await Soru.findAll({ attributes: ["slug", "baslik"], order: [["tarih", "DESC"]] })
    });
    } catch (err) {
        next(err);
    }
};

// ===== ARAMA MOTORLARI İÇİN: /sitemap.xml =====
exports.xml = async (req, res, next) => {
    try {
    const site = siteAdresi(req);
    const sorular = await Soru.findAll({ attributes: ["slug", "tarih"] });
    const bolumler = await Bolum.findAll({ attributes: ["slug"], raw: true });
    const dersler = await Ders.findAll({ attributes: ["slug"], raw: true });
    const duyurular = await Duyuru.findAll({ attributes: ["slug", "tarih"], raw: true });
    const notlar = await yayindakiNotlar(["slug", "tarih"]);

    // Sitedeki bütün herkese açık adresler
    const adresler = [
        ...sabitSayfalar.filter(s => s.xml !== false).map(s => ({ yol: s.yol })),
        ...bolumler.map(b => ({ yol: `/bolum/${b.slug}` })),
        ...dersler.map(d => ({ yol: `/ders/${d.slug}` })),
        ...notlar.map(n => ({ yol: `/not/${n.slug}`, tarih: n.tarih })),
        ...duyurular.map(d => ({ yol: `/duyuru/${d.slug}`, tarih: d.tarih })),
        ...sorular.map(s => ({ yol: `/soru/${s.slug}`, tarih: s.tarih }))
    ];

    // Her adres için bir <url> bloğu üret
    const satirlar = adresler.map(a => {
        const tarihSatiri = a.tarih ? `\n    <lastmod>${a.tarih}</lastmod>` : "";
        return `  <url>\n    <loc>${site}${a.yol}</loc>${tarihSatiri}\n  </url>`;
    });

    const xml =
        `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        satirlar.join("\n") +
        `\n</urlset>`;

    res.type("application/xml").send(xml);
    } catch (err) {
        next(err);
    }
};

// ===== ARAMA MOTORLARINA KURALLAR: /robots.txt =====
exports.robots = (req, res) => {
    const metin =
        "User-agent: *\n" +
        "Disallow: /admin\n" +
        `Sitemap: ${siteAdresi(req)}/sitemap.xml\n`;

    res.type("text/plain").send(metin);
};