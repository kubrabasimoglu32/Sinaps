const { Kullanici, Soru, Cevap, Bolum, Ders, Duyuru, Afis, Not } = require("./iliskiler");
const bcrypt = require("bcryptjs");

// =====================================================================
// BAŞLANGIÇ VERİLERİ
// Veritabanı ilk kez kurulduğunda (tablolar boşken) eklenen örnek kayıtlar.
// Tablolar doluysa hiçbiri tekrar eklenmez; site her zaman veritabanından okur.
// =====================================================================

// Örnek kullanıcıların hepsinin şifresi: 123456 (veritabanına hash'lenmiş hali yazılır)
const ornekSifre = bcrypt.hashSync("123456", 10);

const bolumler = [
    { id: 1, ad: "Yapay Zeka ve Veri Mühendisliği", slug: "yapay-zeka-ve-veri-muhendisligi" },
    { id: 2, ad: "Yazılım Mühendisliği", slug: "yazilim-muhendisligi" }
];

const dersler = [
    { id: 1, bolumId: 1, ad: "Veri Yapıları", slug: "veri-yapilari" },
    { id: 2, bolumId: 1, ad: "Web Programlama", slug: "web-programlama" },
    { id: 3, bolumId: 2, ad: "Siber Güvenlik", slug: "siber-guvenlik" }
];

const kullanicilar = [
    { id: 1, ad: "kubra",  email: "kubra@samsun.edu.tr",  sifre: ornekSifre, rol: "admin",     puan: 340, bolumId: 2, sinif: 3, kayitTarihi: "2026-11-01", kurucu: true },
    { id: 2, ad: "ahmet",  email: "ahmet@samsun.edu.tr",  sifre: ornekSifre, rol: "moderator", puan: 215, bolumId: 1, sinif: 4, kayitTarihi: "2026-11-02" },
    { id: 3, ad: "zeynep", email: "zeynep@samsun.edu.tr", sifre: ornekSifre, rol: "ogrenci",   puan: 180, bolumId: 2, sinif: 2, kayitTarihi: "2026-11-03" },
    { id: 4, ad: "mehmet", email: "mehmet@samsun.edu.tr", sifre: ornekSifre, rol: "ogrenci",   puan: 95,  bolumId: 1, sinif: 1, kayitTarihi: "2026-11-05" },
    { id: 5, ad: "elif",   email: "elif@samsun.edu.tr",   sifre: ornekSifre, rol: "ogrenci",   puan: 60,  bolumId: 2, sinif: 3, kayitTarihi: "2026-11-08" },
    { id: 6, ad: "can",    email: "can@samsun.edu.tr",    sifre: ornekSifre, rol: "ogrenci",   puan: 20,  bolumId: 2, sinif: 0, kayitTarihi: "2026-11-10" }
];

const sorular = [
    {
        id: 1, dersId: 1, baslik: "Bağlı liste ile dizi farkı nedir?", slug: "bagli-liste-ile-dizi-farki-nedir",
        soran: "mehmet", tarih: "2026-11-16", enIyiCevapId: 1,
        icerik: "Vizede çıkar dediler. İkisi de veri saklıyor ama ne zaman hangisini kullanmalıyız? Ekleme ve silme hızı farklı mı?"
    },
    {
        id: 2, dersId: 2, baslik: "Express'te middleware ne işe yarar?", slug: "expresste-middleware-ne-ise-yarar",
        soran: "elif", tarih: "2026-11-14", enIyiCevapId: null,
        icerik: "Derste app.use ile bir şeyler ekledik ama tam olarak ne işe yaradığını anlamadım."
    }
];

const cevaplar = [
    {
        id: 1, soruId: 1, yazan: "kubra", tarih: "2026-11-16",
        icerik: "Dizide elemanlar bellekte yan yana durur, indeksle erişim çok hızlıdır.\nBağlı listede araya ekleme ve silme hızlıdır ama bir elemana ulaşmak için baştan gezmek gerekir."
    },
    { id: 2, soruId: 1, yazan: "ahmet", tarih: "2026-11-16", icerik: "Dizinin boyutu baştan bellidir, bağlı liste ise gerektikçe büyür." },
    { id: 3, soruId: 1, yazan: "zeynep", tarih: "2026-11-17", icerik: "Sık rastgele erişim gerekiyorsa dizi, sık ekleme-silme varsa bağlı liste daha uygun." },
    { id: 4, soruId: 2, yazan: "kubra", tarih: "2026-11-15", icerik: "Middleware, istek route'a ulaşmadan önce araya giren fonksiyondur. Giriş kontrolü, form verisini okuma gibi işleri yapar." }
];

const duyurular = [
    {
        id: 1, baslik: "Final Programı Açıklandı", slug: "final-programi-aciklandi",
        tarih: "2026-11-15", yazar: "kubra",
        icerik: "Güz dönemi final sınav programı yayınlandı.\nSınavlar 5 Ocak'ta başlayıp 16 Ocak'ta sona erecek.\nDers bazında sınav tarihlerini bölüm duyuru panosundan da kontrol etmeyi unutmayın."
    },
    {
        id: 2, baslik: "Sinaps Yayında!", slug: "sinaps-yayinda",
        tarih: "2026-11-10", yazar: "kubra",
        icerik: "Ders notu paylaşım platformumuz Sinaps yayına girdi.\nNotlarını paylaş, puan kazan ve ihtiyacın olan notlara ulaş.\nİlk notunu yükleyenlere ekstra puan!"
    },
    {
        id: 3, baslik: "Kütüphane Çalışma Saatleri Uzatıldı", slug: "kutuphane-calisma-saatleri-uzatildi",
        tarih: "2026-11-05", yazar: "kubra",
        icerik: "Sınav dönemi boyunca merkez kütüphane 24 saat açık olacak."
    }
];

const afisler = [
    { id: 1, baslik: "Yapay Zeka Söyleşisi", tur: "Söyleşi", tarih: "2026-12-03", dosya: null, aciklama: "Bir yapay zeka mühendisiyle soru-cevap.", ekleyen: "kubra" },
    { id: 2, baslik: "Bahar Kodlama Yarışması", tur: "Yarışma", tarih: "2027-03-18", dosya: null, aciklama: "Takımlar 24 saat içinde bir proje geliştirecek.", ekleyen: "kubra" },
    { id: 3, baslik: "Açık Kaynak Günü", tur: "Etkinlik", tarih: "2026-12-10", dosya: null, aciklama: "Açık kaynak projelerini tanıtma buluşması.", ekleyen: "ahmet" },
    { id: 4, baslik: "Kampüs Tiyatro Gösterisi", tur: "Tiyatro", tarih: "2027-01-15", dosya: null, aciklama: "Öğrenci topluluğunun hazırladığı oyun.", ekleyen: "kubra" }
];

const notlar = [
    {
        id: 1, dersId: 1, baslik: "Vize Özeti", slug: "vize-ozeti",
        yukleyen: "kubra", indirme: 42, begeni: 5,
        tur: "Özet", dosyaTuru: "PDF", sayfaSayisi: 8, tarih: "2026-11-15",
        aciklama: "Ağaçlar, yığıtlar ve kuyruklar konularının vize öncesi özeti. Çıkmış sorulardan örnekler var."
    },
    {
        id: 2, dersId: 1, baslik: "Bağlı Listeler Ders Notu", slug: "bagli-listeler-ders-notu",
        yukleyen: "ahmet", indirme: 17, begeni: 2,
        tur: "Ders notu", dosyaTuru: "PDF", sayfaSayisi: 12, tarih: "2026-11-10",
        aciklama: "Tek ve çift yönlü bağlı listeler; ekleme, silme ve arama işlemleri."
    },
    {
        id: 3, dersId: 2, baslik: "Express Router Özeti", slug: "express-router-ozeti",
        yukleyen: "zeynep", indirme: 8, begeni: 1,
        tur: "Özet", dosyaTuru: "PDF", sayfaSayisi: 4, tarih: "2026-11-12",
        aciklama: "Express'te router yapısı, middleware ve route parametreleri."
    }
    
];

const bekleyenNotlar = [
    {
        id: 4, dersId: 1, baslik: "Yığıt ve Kuyruk Özeti", slug: "yigit-ve-kuyruk-ozeti",
        yukleyen: "can", indirme: 0, begeni: 0,
        tur: "Özet", dosyaTuru: "PDF", sayfaSayisi: 5, tarih: "2026-11-16",
        aciklama: "Yığıt ve kuyruk yapılarının özeti, örnek sorularla."
    },
    {
        id: 5, dersId: 3, baslik: "Siber Güvenlik Vize Notları", slug: "siber-guvenlik-vize-notlari",
        yukleyen: "elif", indirme: 0, begeni: 0,
        tur: "Ders notu", dosyaTuru: "PDF", sayfaSayisi: 10, tarih: "2026-11-16",
        aciklama: "Temel kavramlar, saldırı türleri ve şifreleme."
    }
];

// =====================================================================
// EKLEME FONKSİYONLARI
// =====================================================================

// Bölümler ve dersler (diğer her şey bunlara bağlı olduğu için ilk sırada)
const bolumVeDersleriEkle = async () => {
    if ((await Bolum.count()) > 0) return;

    await Bolum.bulkCreate(bolumler.map((b) => ({ id: b.id, ad: b.ad, slug: b.slug })));
    await Ders.bulkCreate(dersler.map((d) => ({ id: d.id, bolumId: d.bolumId, ad: d.ad, slug: d.slug })));
    console.log("Örnek bölümler ve dersler eklendi.");
};

const kullanicilariEkle = async () => {
    if ((await Kullanici.count()) > 0) return;

    await Kullanici.bulkCreate(
        kullanicilar.map((k) => ({
            id: k.id,
            ad: k.ad,
            email: k.email,
            sifre: k.sifre,
            rol: k.rol,
            kurucu: k.kurucu || false,
            puan: k.puan || 0,
            bolumId: k.bolumId,
            sinif: k.sinif,
            profilFoto: k.profilFoto || null
        }))
    );
    console.log("Örnek kullanıcılar eklendi.");
};

const sorulariEkle = async () => {
    if ((await Soru.count()) > 0) return;

    // Kullanıcı adından id'sine geçiş tablosu: { kubra: 1, mehmet: 4, ... }
    const idler = {};
    (await Kullanici.findAll()).forEach((k) => { idler[k.ad] = k.id; });

    await Soru.bulkCreate(
        sorular.map((s) => ({
            id: s.id,
            baslik: s.baslik,
            slug: s.slug,
            icerik: s.icerik,
            dersId: s.dersId,
            tarih: s.tarih,
            enIyiCevapId: s.enIyiCevapId,
            kullaniciId: idler[s.soran]
        }))
    );

    await Cevap.bulkCreate(
        cevaplar.map((c) => ({
            id: c.id,
            soruId: c.soruId,
            icerik: c.icerik,
            tarih: c.tarih,
            kullaniciId: idler[c.yazan]
        }))
    );
    console.log("Örnek sorular ve cevaplar eklendi.");
};

// Duyurular (yazar adı → kullanıcı id'si)
const duyurulariEkle = async () => {
    if ((await Duyuru.count()) > 0) return;

    const idler = {};
    (await Kullanici.findAll()).forEach((k) => { idler[k.ad] = k.id; });

    await Duyuru.bulkCreate(
        duyurular.map((d) => ({
            id: d.id,
            baslik: d.baslik,
            slug: d.slug,
            icerik: d.icerik,
            tarih: d.tarih,
            kullaniciId: idler[d.yazar] || null
        }))
    );
    console.log("Örnek duyurular eklendi.");
};

// Galeri afişleri (ekleyen adı → kullanıcı id'si)
const afisleriEkle = async () => {
    if ((await Afis.count()) > 0) return;

    const idler = {};
    (await Kullanici.findAll()).forEach((k) => { idler[k.ad] = k.id; });

    await Afis.bulkCreate(
        afisler.map((a) => ({
            id: a.id,
            baslik: a.baslik,
            tur: a.tur,
            tarih: a.tarih,
            aciklama: a.aciklama,
            dosya: a.dosya,
            kullaniciId: idler[a.ekleyen] || null
        }))
    );
    console.log("Örnek afişler eklendi.");
};

// Notlar: yayındakiler "onaylandi", bekleyenler "beklemede" (yükleyen adı → kullanıcı id'si)
const notlariEkle = async () => {
    if ((await Not.count()) > 0) return;

    const idler = {};
    (await Kullanici.findAll()).forEach((k) => { idler[k.ad] = k.id; });

    const kayit = (n, durum) => ({
        id: n.id,
        dersId: n.dersId,
        baslik: n.baslik,
        slug: n.slug,
        aciklama: n.aciklama,
        tur: n.tur,
        dosyaTuru: n.dosyaTuru,
        sayfaSayisi: n.sayfaSayisi,
        tarih: n.tarih,
        indirme: n.indirme,
        begeni: n.begeni,
        durum: durum,
        kullaniciId: idler[n.yukleyen]
    });

    await Not.bulkCreate([
        ...notlar.map(n => kayit(n, "onaylandi")),
        ...bekleyenNotlar.map(n => kayit(n, "beklemede"))
    ]);
    console.log("Örnek notlar eklendi.");
};

// Örnek veriler SADECE veritabanı sıfırdan kurulurken (hiç kullanıcı yokken) eklenir.
// Eskiden her tablo "boşsam doldur" diye ayrı bakıyordu: admin bütün soruları silince
// örnek sorular geri geliyordu (hem de silinmiş derslere bağlı olarak).
const baslangicVerisiEkle = async () => {
    if ((await Kullanici.count()) > 0) return;

    await bolumVeDersleriEkle();
    await kullanicilariEkle();
    await sorulariEkle();
    await duyurulariEkle();
    await afisleriEkle();
    await notlariEkle();
};

// =====================================================================
// GÜNCELLEME: Kullanıcılara slug (SEO uyumlu profil adresi)
// =====================================================================
// sync() var olan tabloya sütun eklemez. Tablo slug eklenmeden önce oluştuğu için
// sütun yoksa burada eklenir (küçük bir "migration"), sonra slug'ı boş olanlar doldurulur.
const kullaniciSluglari = async () => {
    const tablo = await Kullanici.sequelize.getQueryInterface().describeTable("kullanicilar");
    if (!tablo.slug) {
        const qi = Kullanici.sequelize.getQueryInterface();
        // İki adımda: önce sütun, sonra "benzersiz" indeksi
        // (bazı veritabanları var olan tabloya UNIQUE sütunu tek adımda eklemeye izin vermiyor)
        await qi.addColumn("kullanicilar", "slug", {
            type: Kullanici.rawAttributes.slug.type,
            allowNull: true
        });
        await qi.addIndex("kullanicilar", ["slug"], { unique: true, name: "kullanicilar_slug_unique" });
        console.log("kullanicilar tablosuna slug sütunu eklendi.");
    }

    // Slug'ı olmayanlar: modeldeki beforeValidate hook'u slug'ı üretir.
    // save() hiçbir alan değişmemişse hook'ları çalıştırmadan döner; bu yüzden ad "değişmiş" işaretlenir.
    const eksikler = await Kullanici.findAll({ where: { slug: null }, order: [["id", "ASC"]] });
    for (const kisi of eksikler) {
        kisi.changed("ad", true);
        await kisi.save();   // sırayla: aynı adlı iki kişi aynı anda aynı slug'ı almasın
    }
    if (eksikler.length) console.log(`${eksikler.length} kullanıcının profil adresi oluşturuldu.`);
};

module.exports = baslangicVerisiEkle;
module.exports.kullaniciSluglari = kullaniciSluglari;