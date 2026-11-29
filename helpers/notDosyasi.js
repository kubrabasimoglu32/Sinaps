const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const { PDFDocument } = require("pdf-lib");

// Onaylı ve onaysız bütün not dosyaları burada (public DIŞINDA)
const NOT_KLASORU = path.join(__dirname, "..", "uploads", "notlar");
fs.mkdirSync(NOT_KLASORU, { recursive: true });

const MAKS_FOTO_BOYUTU = 5 * 1024 * 1024;   // fotoğraf başına 5 MB
const A4 = { genislik: 595, yukseklik: 842 }; // PDF birimiyle A4 sayfa
const KENAR = 20;

// Bilinen bir sorunu kodla birlikte fırlatır (controller bunu kullanıcı mesajına çevirir)
const hata = (kod) => Object.assign(new Error(kod), { notHatasi: kod });

// Dosyanın İLK BAYTLARINA bakarak gerçek türünü bulur ("imza" / magic number)
//   PDF: "%PDF"   JPG: FF D8 FF   PNG: 89 50 4E 47 0D 0A 1A 0A
// Adı .pdf olan ama içi başka bir şey olan dosya böylece yakalanır
const gercekTur = async (dosyaYolu) => {
    const dosya = await fsp.open(dosyaYolu, "r");
    const bas = Buffer.alloc(8);
    await dosya.read(bas, 0, 8, 0);
    await dosya.close();

    if (bas.subarray(0, 4).toString("latin1") === "%PDF") return "pdf";
    if (bas[0] === 0xff && bas[1] === 0xd8 && bas[2] === 0xff) return "jpg";
    if (bas.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
    return null;
};

// Sunucuda kullanılacak benzersiz dosya adı
const yeniAd = () => `${Date.now()}-${Math.round(Math.random() * 1e6)}.pdf`;

// Geçici klasördeki dosyaları alır, kontrol eder ve kalıcı not dosyasını üretir
//   - Tek PDF: geçerli bir PDF mi diye açılır, sayfa sayısı okunur
//   - 1-10 fotoğraf: her biri bir A4 sayfa olacak şekilde tek PDF'te birleştirilir
// Döndürdüğü: { dosya, sayfaSayisi, dosyaTuru }
exports.notDosyasiHazirla = async (dosyalar) => {
    const turler = await Promise.all(dosyalar.map(d => gercekTur(d.path)));
    if (turler.includes(null)) throw hata("icerik");

    const pdfSayisi = turler.filter(t => t === "pdf").length;
    if (pdfSayisi > 0 && dosyalar.length > 1) throw hata("karisik");

    const ad = yeniAd();
    const hedef = path.join(NOT_KLASORU, ad);

    // ----- 1) Tek PDF -----
    if (pdfSayisi === 1) {
        let pdf;
        try {
            pdf = await PDFDocument.load(await fsp.readFile(dosyalar[0].path), { ignoreEncryption: true });
        } catch {
            throw hata("bozuk");
        }
        await fsp.copyFile(dosyalar[0].path, hedef);
        return { dosya: ad, sayfaSayisi: pdf.getPageCount(), dosyaTuru: "PDF" };
    }

    // ----- 2) Fotoğraflar → tek PDF -----
    if (dosyalar.some(d => d.size > MAKS_FOTO_BOYUTU)) throw hata("fotoBoyut");

    const pdf = await PDFDocument.create();
    for (let i = 0; i < dosyalar.length; i++) {
        const baytlar = await fsp.readFile(dosyalar[i].path);
        let resim;
        try {
            resim = turler[i] === "jpg" ? await pdf.embedJpg(baytlar) : await pdf.embedPng(baytlar);
        } catch {
            throw hata("bozuk");
        }

        // Fotoğrafı oranını bozmadan A4 sayfaya sığdır ve ortala
        const olcek = Math.min(
            (A4.genislik - 2 * KENAR) / resim.width,
            (A4.yukseklik - 2 * KENAR) / resim.height,
            1
        );
        const g = resim.width * olcek;
        const y = resim.height * olcek;
        const sayfa = pdf.addPage([A4.genislik, A4.yukseklik]);
        sayfa.drawImage(resim, { x: (A4.genislik - g) / 2, y: (A4.yukseklik - y) / 2, width: g, height: y });
    }
    await fsp.writeFile(hedef, await pdf.save());
    return { dosya: ad, sayfaSayisi: dosyalar.length, dosyaTuru: "Fotoğraf" };
};

// Geçici dosyaları siler (işlem başarılı da olsa başarısız da olsa çağrılır)
exports.geciciDosyalariSil = (dosyalar = []) =>
    Promise.all(dosyalar.map(d => fsp.unlink(d.path).catch(() => {})));

// Not dosyasının diskteki yolu
// path.basename: veritabanındaki ad "../../index.js" gibi bir şey olsa bile klasör dışına çıkılamaz
exports.notDosyaYolu = (ad) => path.join(NOT_KLASORU, path.basename(ad));

// Not dosyasını diskten siler (reddedilen not için)
exports.notDosyasiSil = (ad) => ad ? fsp.unlink(exports.notDosyaYolu(ad)).catch(() => {}) : Promise.resolve();
