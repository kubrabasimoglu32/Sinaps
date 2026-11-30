# Sinaps – Değişiklik Günlüğü

Veritabanına (MySQL + Sequelize) geçiş sırasında yapılan değişiklikler, sırasıyla.

---

## 1. MySQL kurulumu ve bağlantı
- MySQL Server 8.0 ve Workbench kuruldu (Custom kurulum, port 3306).
- Workbench'te veritabanı oluşturuldu:
  `CREATE DATABASE sinaps CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;`
  - `utf8mb4`: Türkçe karakterler ve emojiler doğru saklanır.
  - `utf8mb4_turkish_ci`: Sıralama ve karşılaştırma Türkçe kurallara göre (i/İ, ı/I), büyük/küçük harfe duyarsız.
- Paketler: `sequelize` (ORM), `mysql2` (MySQL sürücüsü), `dotenv` (.env okuma).
- `.env`: Veritabanı bilgileri ve şifre burada, `.gitignore` sayesinde GitHub'a gitmez.
- `config/database.js`: Sequelize bağlantısı ve `baglantiTest()`.

## 2. Kullanıcılar tablosu
- `models/Kullanici.js`: ad, email (ikisi de `unique`), sifre (bcrypt hash), rol (`ENUM`), kurucu, puan, bolumId, sinif, profilFoto.
  Sequelize `id`, `createdAt`, `updatedAt` alanlarını kendisi ekler. Kayıt tarihi olarak `createdAt` kullanılıyor.
- `index.js`: `sequelize.sync()` → modellere bakıp eksik tabloları oluşturur, var olan tabloyu değiştirmez.
- `models/seed.js`: Tablo boşsa dummy'deki örnek verileri ekler. Doluysa hiçbir şey yapmaz (veriler iki kez eklenmez).
- Kayıt artık `@gmail.com` adreslerini kabul ediyor (`authController.js` → `OKUL_ALAN_ADI`).
- Veritabanındaki örnek e-postalar SQL ile güncellendi (`REPLACE(... '@samsun.edu.tr', '@gmail.com') WHERE id > 0`).
  `WHERE id > 0`: Workbench'in "safe update" modu, anahtar sütun kullanmayan toplu güncellemeyi engelliyor.

## 3. Giriş, kayıt, oturum, ayarlar ve profil
- `authController.js`: Kayıt ve giriş veritabanından (`Kullanici.findOne`, `Kullanici.create`). `async/await` + `try/catch`.
- `middleware/locals.js`: Her istekte oturumdaki kullanıcının rolü ve fotoğrafı veritabanından güncelleniyor (`findByPk`). Kullanıcı silinmişse oturum kapanıyor.
- `ayarlarController.js`: Bölüm/sınıf `Kullanici.update`, şifre ve fotoğraf `findByPk` + `save()` ile kaydediliyor.
- `profilController.js`: Kullanıcı veritabanından okunuyor (yeni kayıtlı hesaplarda çıkan hata düzeltildi).

## 4. Soru-cevap ve puan sistemi
- `models/Soru.js`, `models/Cevap.js`, `models/PuanHareketi.js` (tablo: `puan_hareketleri`).
- `models/iliskiler.js`: Tablolar arası bağlar (`hasMany` / `belongsTo`).
  - Yazar artık isimle değil kullanıcı `id`'si (`kullaniciId`) ile tutuluyor. Kullanıcı adı değişse bile soru ve cevaplar kopmaz.
  - `onDelete: "CASCADE"`: Kullanıcı silinirse soruları ve cevapları, soru silinirse cevapları da silinir.
  - En iyi cevap bağlantısında `constraints: false`: Soru ↔ cevap birbirine bağlı olduğu için veritabanı kısıtı koyulmadı.
- `helpers/puan.js`: `puanVer` artık `async`, puanı veritabanına yazıyor ve her değişikliği `puan_hareketleri` tablosuna kaydediyor. Puan sıfırın altına inmez.
  Dışa aktarma `module.exports = { puanVer }` oldu, her yerde `const { puanVer } = require(...)` ile alınıyor.
- `soruController.js`, `moderasyonController.js`: Soru listesi, detay, soru sorma, cevap yazma, en iyi seçme, silme veritabanından.
  - Düzeltilen hata: En iyi cevap değiştirildiğinde -15 puan yanlışlıkla **yeni** cevabın sahibinden düşüyordu, artık **eski** cevabın sahibinden düşüyor.
  - "Soruyu soran ben miyim?" kontrolü isim yerine `id` ile yapılıyor.
- `adminController.js`: Not onay/ret puanları veritabanına yazılıyor (notlar henüz dummy'de).
- Karşılaşılan hata: `puan_hareketleri` tablosu bağlantı tanımlanmadan önce oluştuğu için `kullaniciId` sütunu yoktu (`sync()` mevcut tabloyu değiştirmez). Tablo `DROP TABLE` ile silindi, sunucu yeniden oluşturdu.

## 5. Dummy'den okumaya devam eden sayfaların düzeltilmesi
- `models/soru.js` → `Soru.js`, `models/cevap.js` → `Cevap.js`: Windows büyük/küçük harfe bakmaz ama Render (Linux) bakar, yanlış adla site açılmazdı.
- `kullaniciController.js`: Admin > Kullanıcılar veritabanından. **Önemli hata:** Rol değişikliği önceden dummy'ye yazılıyordu, giriş kontrolü veritabanına baktığı için etkisizdi.
- `siteController.js`: Ana sayfadaki liderler ve son sorular, bölüm/ders sayfalarındaki soru sayıları, not sayfasındaki yükleyen kişi veritabanından.
- `haritaController.js`: Site haritası ve `sitemap.xml` soruları veritabanından.
- `profilController.js`: Sorular, cevaplar ve puan geçmişi veritabanından.
- Yeni `helpers/soruListesi.js`: `soruOzetleri(kosul, limit)` – ana sayfa ve ders sayfası soru listesini aynı yerden alıyor.

## 6. Bölümler ve dersler
- `models/Bolum.js` (`bolumler`), `models/Ders.js` (`dersler`).
- `iliskiler.js`: Bölüm → ders (`CASCADE`), ders → soru, bölüm → kullanıcı.
  - Ders → soru ve bölüm → kullanıcı bağlarında `constraints: false`: Eski tablolara veritabanı kısıtı eklenmiyor, bağlantı sadece kodda kuruluyor. Böylece mevcut tablolarda değişiklik gerekmedi.
  - `Soru.belongsTo(Ders, { as: "ders" })`: Sequelize "Ders" adını İngilizce çoğul sanıp "Der" yapıyordu (`s.Ders` boş geliyordu). Adı biz verdik, veri `s.ders` olarak geliyor.
- `seed.js`: Bölüm ve dersler, diğer her şeyden **önce** ekleniyor.
- Bölüm/ders okuyan controller'lar veritabanına geçti: `siteController`, `soruController`, `moderasyonController`, `authController`, `ayarlarController`, `profilController`, `haritaController`, `adminController`, `helpers/soruListesi.js`.
  View dosyalarına dokunulmadı: Veriler `raw: true` ile aynı şekilde (`{ id, ad, slug, bolumId }`) getiriliyor.
- `sync({ alter: true })` planlanmıştı ama **yapılmadı**: MySQL'de her yeniden başlatmada `unique` alanlar için yeni indeks ekleyebiliyor, nodemon çok sık yeniden başlattığı için zamanla "çok fazla indeks" hatası verebilirdi. Bağlantılar `constraints: false` ile kurulduğu için gerek de kalmadı.
- Test: Projenin bir kopyası SQLite ile çalıştırılıp bütün sayfalar, giriş, soru sorma, cevap, en iyi cevap ve rol değiştirme denendi.

## 7. Duyurular
- `models/Duyuru.js` (`duyurular`): baslik, slug (`unique`), icerik (`TEXT`), tarih.
- `iliskiler.js`: Kullanıcı → duyuru. Yazar `kullaniciId` ile tutuluyor.
  `onDelete: "SET NULL"`: Yazan kullanıcı silinirse duyuru silinmez, yazar boş kalır ve sayfada "Silinmiş kullanıcı" yazar.
- `seed.js`: Örnek 3 duyuru (yazar adı → kullanıcı id'si), kullanıcılardan sonra ekleniyor.
- `adminController.js`: Listeleme, ekleme, düzenleme ve silme veritabanından.
  - Slug çakışma kontrolü artık veritabanındaki slug'lara bakıyor (`duyuruSluglari`). Düzenlemede `Op.ne` ile duyurunun kendi slug'ı hariç tutuluyor.
  - Ekleme ve düzenleme formu tek yardımcıdan gösteriliyor (`duyuruFormu`).
- `siteController.js`: `yeniDuyurular(kosul, limit)` veritabanından okuyor. Ana sayfa (son 3), `/duyurular`, `/duyuru/:slug` (yanında diğer 3 duyuru).
- `haritaController.js`: Site haritası ve `sitemap.xml` duyuruları veritabanından.
- View dosyalarına dokunulmadı: Veri aynı şekilde (`{ id, baslik, slug, tarih, icerik, yazar }`) gönderiliyor.
- Test: Listeleme, detay, olmayan duyuruda 404, aynı başlıkla ekleme (`sinaps-yayinda-2`), boş form uyarısı, düzenlemede slug yenilenmesi, silme.

## 8. Galeri afişleri
- `models/Afis.js` (`afisler`): baslik, tur (serbest metin), tarih, aciklama, dosya (resim adresi).
- `iliskiler.js`: Kullanıcı → afiş, `onDelete: "SET NULL"` (ekleyen silinirse afiş kalır).
  `as: "ekleyenKisi"`: Sayfaya gönderilen `ekleyen` (kişinin adı) alanıyla karışmasın diye bağlantıya ayrı bir ad verildi.
- `seed.js`: Örnek 4 afiş (ekleyen adı → kullanıcı id'si).
- `galeriController.js`: `/galeri` ve tür filtresi veritabanından. Türler hâlâ afişlerden otomatik çıkıyor (`helpers/afisTur.js` değişmedi).
- `adminGaleriController.js`: Listeleme, ekleme, düzenleme, silme veritabanından.
  - Ortak yardımcılar: `mevcutTurler()` (formdaki öneri listesi), `formBilgisi(req)` (form alanlarını okur ve temizler).
  - Resim güvenliği: Kayıt başarısız olursa yeni yüklenen resim diskten siliniyor. Resim değiştirilirken eski resim, yeni kayıt **başarılı olduktan sonra** siliniyor. Silmede önce kayıt, sonra resim siliniyor.
- Önceden panelden eklenen "deneme" afişi bellekte durduğu için kayboldu. Resim dosyası `public/uploads/galeri` klasöründe duruyor.
- Test: Galeri ve tür filtresi, bilinmeyen türde tüm afişler, resimli ekleme, aynı türün farklı yazımla eklenmesi (tek düğme), resimsiz ekleme ve PDF uyarısı, resim değiştirme (eski resim siliniyor), resimsiz düzenleme (resim korunuyor), moderatörde Sil düğmesi yok ve silme isteği 403, admin silme.

## 9. Notlar
- `models/Not.js` (`notlar`): baslik, slug (`unique`), aciklama, tur, dosyaTuru, sayfaSayisi, tarih, indirme, begeni, **durum**, dosya.
  - Yayındaki ve onay bekleyen notlar artık **tek tabloda**. Farkı `durum` alanı gösteriyor: `ENUM("beklemede", "onaylandi")`, varsayılan `"beklemede"`.
  - Onaylanınca not başka listeye taşınmıyor, sadece `durum` değişiyor.
  - `dosya` alanı şimdiden eklendi (not yükleme özelliğinde dolacak), böylece tabloyu sonra değiştirmek gerekmeyecek.
- `iliskiler.js`: Kullanıcı → not ve ders → not (`CASCADE`).
  `as: "yukleyenKisi"` (sayfaya giden `yukleyen` adıyla karışmasın), `as: "ders"` ("Ders" → "Der" sorunu).
- Yeni `helpers/notListesi.js`:
  - `ONAYLI = { durum: "onaylandi" }`: Herkese açık sayfalarda her zaman bu koşul kullanılıyor.
  - `notOzetleri(kosul, limit)`: Notları yükleyen adı ve ders bilgisiyle birlikte veriyor (6 controller aynı fonksiyonu kullanıyor).
- `seed.js`: 3 onaylı ve 2 bekleyen örnek not.
- `adminController.js`:
  - Panel ve "Not onayları" bekleyen notları veritabanından, ilk gelen ilk sırada gösteriyor.
  - Onayla: `durum = "onaylandi"`, yükleyene +20 puan. Reddet: not siliniyor, yükleyenden -5 puan.
  - Sadece `durum: "beklemede"` olan not onaylanıp reddedilebiliyor. Zaten onaylı bir not için istek gelirse hiçbir şey olmuyor (aynı not için iki kez puan verilemez).
- `routes/admin.js`: Menüdeki turuncu bekleyen not sayacı `Not.count({ where: { durum: "beklemede" } })`.
- `siteController.js`: Ana sayfa, bölüm, ders ve not detay sayfaları. Bölüm ve ders not sayıları sadece yayındaki notlardan.
  - **Güvenlik:** Beklemedeki bir not, adresi bilinse bile açılmıyor (404).
- `profilController.js`: Kişinin yayındaki notları ve toplam indirme sayısı. Onay bekleyen notları sadece kendisi görüyor.
- `kullaniciController.js`: Admin > Kullanıcılar'daki not sayısı (sadece yayındaki notlar).
- `haritaController.js`: Site haritası ve `sitemap.xml`'de sadece yayındaki notlar.
- `soruController.js`: Soru sayfasındaki "bu dersin not sayısı".
- Artık `data/dummy.js`'i sadece `seed.js` kullanıyor (ilk kurulumda örnek veri eklemek için).
- Test: Bütün sayfalar, beklemedeki notun ana sayfada, ders sayfasında ve sitemap'te görünmemesi, adresiyle açılınca 404 vermesi, profilde sadece sahibine görünmesi, menü sayacı, onaylama (+20 ve puan geçmişi), reddetme (-5), zaten onaylı notu tekrar onaylama.

## 10. Not yükleme ve indirme hakkı
Yeni paket: **`pdf-lib`** (PDF'in sayfa sayısını okumak, fotoğrafları PDF'e çevirmek; saf JavaScript).

### Yükleme
- `routes/not.js`, `controllers/notController.js`, `views/not-yukle.ejs` (yeni).
  - `GET/POST /not-yukle`: Sadece giriş yapmış kullanıcı. `girisGerekli` dosya alma middleware'inden **önce**: giriş yapmamış biri sunucuya dosya bile gönderemiyor.
  - Not `"beklemede"` olarak kaydediliyor. Ders sayfasından gelindiyse ders seçili geliyor (`?ders=...`).
  - Tür sadece listeden: Ders notu, Özet, Çıkmış sorular, Ödev çözümü.
  - Multipart form olduğu için CSRF token'ı adreste (`?_csrf=...`), profil fotoğrafındaki gibi.
- `middleware/notYukleme.js` (yeni): Multer. Dosyalar önce `uploads/gecici` klasörüne. Dosya başına 10 MB, en fazla 10 dosya.
- `helpers/notDosyasi.js` (yeni):
  - **Gerçek tür kontrolü:** Dosyanın ilk baytlarına ("imza", magic number) bakılıyor: PDF `%PDF`, JPG `FF D8 FF`, PNG `89 50 4E 47...`. Adı `.pdf` olup içi başka bir şey olan dosya reddediliyor.
  - **Tek PDF:** `pdf-lib` ile açılıyor (bozuksa reddediliyor), sayfa sayısı dosyadan okunuyor.
  - **1-10 fotoğraf (her biri en fazla 5 MB):** Her fotoğraf oranı bozulmadan bir A4 sayfaya sığdırılıp tek PDF'te birleştiriliyor.
  - PDF ve fotoğraf birlikte seçilemez.
  - Kalıcı dosyalar `uploads/notlar` içinde (**`public` dışında**, doğrudan adresi yok). Dosya adı zaman + rastgele sayı.
  - Geçici dosyalar işlem başarılı da olsa başarısız da olsa siliniyor (`finally`). Veritabanı kaydı başarısız olursa üretilen PDF de siliniyor.
  - `path.basename`: Veritabanındaki ad bozuk olsa bile klasör dışına çıkılamıyor.
- `.gitignore`: `uploads/` (öğrenci dosyaları GitHub'a gitmiyor).

### İnceleme (admin/moderatör)
- `GET /admin/notlar/:id/dosya`: Dosya tarayıcıda açılıyor (`Content-Disposition: inline`). Hak harcamıyor, sayaç artmıyor.
- `onay-tablosu.ejs`: Dosyası olan bekleyen notlarda **İncele** düğmesi.
- `adminController.js`: Reddedilen notun dosyası diskten de siliniyor.

### İndirme ve hak sistemi
- `models/Indirme.js` (yeni, `indirmeler`): Kim hangi notu indirdi, `ucretli` (hak harcadı mı). Kişi + not için **unique** indeks.
- `helpers/indirmeHakki.js` (yeni): Kurallar ve hesap.
  - Başlangıç 5 hak, onaylanan her not için +3.
  - **Hak bir sütunda tutulmuyor, hesaplanıyor:** `kalan = 5 + 3 × onaylı not − ücretli indirme`. Kullanıcılar tablosuna sütun eklemek gerekmedi (sync mevcut tabloyu değiştirmiyor), sayı da hiçbir zaman bozulamıyor.
  - Hak harcamayanlar: admin/moderatör (sınırsız), kendi notu, daha önce indirdiği not.
- `notController.indir` — `POST /not/:slug/indir`:
  - Sadece onaylı not. Hak yoksa not sayfasına `?durum=hakYok` ile dönüyor.
  - İlk indirmede kayıt oluşuyor (`findOrCreate`) ve notun indirme sayısı 1 artıyor. Aynı kişi tekrar indirince ne hak gidiyor ne sayı artıyor.
  - **Neden POST?** Hak harcayan bir işlem. GET olsaydı başka bir site `<img src=".../indir">` ile ziyaretçinin hakkını harcatabilirdi. POST + CSRF bunu engelliyor.
  - `GET /not/:slug/indir`: Giriş yapmamış kişiyi girişe, girişten sonra not sayfasına geri götürüyor.
- `siteController.notDetay`: Gerçek hak bilgisi ve mesaj (`?durum=hakYok|dosyaYok`).
- `views/not.ejs`: Ziyaretçiye "Giriş yap ve indir", admin/moderatöre "Sınırsız", diğerlerine kalan/toplam hak. İndir düğmesi POST formu. Altında "1 hak harcar" ya da "hakkını harcamaz" yazıyor. Dosyası olmayan örnek notlarda "Bu örnek notun dosyası yok".
- `views/ders.ejs`: "Not yükle" düğmeleri o dersi seçili getiriyor.
- `index.js`: `routes/not.js` eklendi.

### Test edilenler
Ziyaretçi yükleme sayfasına giremiyor, CSRF'siz dosya gönderemiyor. PDF (sayfa sayısı doğru), 3 fotoğraf → 3 sayfalık PDF. Reddedilenler: içi PDF olmayan `.pdf`, PDF + fotoğraf, 6 MB fotoğraf, txt, 11 fotoğraf, dosyasız form, listede olmayan tür. Geçici klasör her seferinde boşalıyor. İnceleme sadece admin/moderatöre açık. Onaysız not indirilemiyor. Hak: 5 → indirince 4, aynı notu tekrar indirmek hak harcamıyor, 5 farklı not sonrası "hakkın bitti", daha önce indirilen not yine indirilebiliyor, kendi notu ücretsiz, admin sınırsız, onaylanan not başına +3. İndirme sayısı kişi başına bir kez artıyor. CSRF'siz indirme isteği 403. Reddedilen notun dosyası siliniyor.

## 11. Arama, küçük eksikler, Bölüm ve dersler, dummy.js'in kaldırılması

### Arama (`/ara?q=...`)
- `controllers/aramaController.js`, `views/ara.ejs` (yeni), `routes/site.js` (1 satır).
- Notlarda (başlık + açıklama, **sadece onaylılar**), sorularda (başlık + içerik) ve derslerde (ad) arıyor, sonuçları gruplayarak gösteriyor. Her gruptan en fazla 20 sonuç.
- En az 2 karakter, en fazla 100 karakter.
- `LIKE '%kelime%'` ile aranıyor. Kullanıcının yazdığı `%` ve `_` işaretlerinin başına `\` ekleniyor (`likeKalibi`), yoksa "%" yazan herkes bütün kayıtları getirirdi.
- MySQL `utf8mb4_turkish_ci` olduğu için büyük/küçük harf ve İ/ı farkı sorun değil ("VERİ" yazan "veri yapıları"nı buluyor).
- Aramaya yazılan metin `<%= %>` ile gösterildiği için `<script>` gibi kodlar çalışmıyor (XSS koruması).

### Küçük eksikler
- `navbar.ejs`: Giriş yapmış kişiye turuncu **Not yükle** düğmesi.
- `admin/partials/menu.ejs`: **Galeri** bağlantısı moderatörün de gördüğü bölüme taşındı (galeriye ekleme/düzenleme yetkisi zaten vardı, silme hâlâ sadece admin'de).

### Admin > Bölüm ve dersler (sadece admin)
- `controllers/adminDersController.js`, `views/admin/dersler.ejs`, `views/admin/bolum-ders-form.ejs` (yeni), `routes/admin.js`.
- Tek sayfada bölümler, dersleri ve her dersin not/soru sayısı. Bölüm ve ders ekleme, düzenleme, silme. Slug otomatik.
- Aynı adda iki bölüm, aynı bölümde aynı adda iki ders eklenemiyor (büyük/küçük harf ve Türkçe karakter farkı yok sayılıyor). Farklı bölümlerde aynı adlı ders olabilir (`veritabani`, `veritabani-2`).
- Dersi düzenlerken bölümü değiştirerek başka bölüme **taşınabiliyor**.
- **Silme kuralı:** Bağlantılar `CASCADE` olduğu için bölüm silinse dersleri, ders silinse notları da silinirdi. Bu yüzden:
  - Notu (onaylı ya da bekleyen) veya sorusu olan ders silinemiyor.
  - Dersi ya da kayıtlı öğrencisi olan bölüm silinemiyor.
  - Sil düğmesi sadece silinebilecek kayıtlarda görünüyor; adres elle yazılsa bile sunucu da kontrol ediyor.

### `data/dummy.js` kaldırıldı
- Örnek veriler (bölüm, ders, kullanıcı, soru, cevap, duyuru, afiş, not) `models/seed.js` içine taşındı ("Başlangıç verileri"). Kullanılmayan `puanHareketleri` örnekleri alınmadı.
- `data/dummy.js` ve `data` klasörü silindi. Site her zaman veritabanından okuyor; `seed.js` sadece tablolar boşken (ilk kurulumda) çalışıyor.
- Not: Örnek kullanıcıların e-postaları `seed.js`'te hâlâ `@samsun.edu.tr`. Mevcut veritabanında SQL ile `@gmail.com` yapılmıştı. Sadece sıfırdan kurulan bir veritabanını etkiler; girişte alan adı kontrolü olmadığı için sorun çıkarmaz.

### Test edilenler
`data` klasörü olmadan sıfırdan kurulum (6 tablo dolduruldu). Arama: boş, 1 harf, sonuçlu, sonuçsuz, `%%`, beklemedeki notların hiç çıkmaması, `<script>`. Navbar düğmesi sadece girişliye, moderatör menüsünde Galeri var ama Bölüm ve dersler yok, `/admin/dersler` moderatöre 403. Bölüm/ders ekleme, aynı ad uyarıları, geçersiz bölüm, düzenleme + taşıma (yeni adres çalışıyor), boş adla düzenleme uyarısı, dolu ders ve bölüm silinemiyor, boş olanlar siliniyor. Bütün genel sayfalar 200.

## 12. Admin içi dolu dersi silebiliyor
- Önceki kural ("notu ya da sorusu olan ders silinemez") kaldırıldı. Bölüm silme kuralı aynı kaldı (dersi ya da öğrencisi olan bölüm silinemez), bölüm silme sonra ele alınacak.
- `views/admin/dersler.ejs`: Her derste **Sil** var. Boş ders küçük onay kutusuyla hemen siliniyor; içi dolu derste Sil onay sayfasına gidiyor.
- `views/admin/ders-sil.ejs` (yeni): Neyin silineceğini gösteriyor (kaç not, kaçı onay bekliyor, kaç soru ve cevap). Admin **dersin adını tam olarak yazarak** onaylıyor (GitHub'da depo silme gibi). Ad yanlışsa silinmiyor.
- `controllers/adminDersController.js`:
  - `dersSilOnay` (GET) ve `dersSil` (POST). İçi doluysa sunucu da adın doğru yazıldığını kontrol ediyor (sadece sayfadaki kutuya güvenilmiyor).
  - Silinenler: indirme kayıtları → notlar → sorular (en iyi cevap bağlantısı önce boşaltılıyor) → cevaplar → ders.
  - Hepsi **tek transaction** içinde (`sequelize.transaction`): biri başarısız olursa hiçbiri silinmez, yarım kalmış veri olmaz.
  - Not dosyaları, veritabanı silme başarılı olduktan **sonra** diskten siliniyor.
- `routes/admin.js`: `GET /admin/dersler/:id/sil` (onay sayfası, sadece admin).
- Yan etkiler (bilinçli karar):
  - Puanlar ve puan geçmişi kalıyor (öğrencinin emeği).
  - İndirme hakkı hesaplandığı için: o dersten not indirenler harcadıkları hakkı geri alıyor, notu onaylanmış yükleyenler o notlardan kazandıkları +3 hakkı kaybediyor.
- Test: Not yükle → onayla → başka öğrenci indirsin → dersi sil. Adsız ve küçük harfle yazılmış ad reddedildi, doğru adla silindi. Ders, notları, soruları 404; dosya diskten silindi; indiren öğrencinin hakkı 4/5 → 5/5; yükleyenin hakkı 11 → 8, puanı aynı. Diğer bütün sayfalar 200. Moderatör onay sayfasına giremiyor (403). Boş ders doğrudan siliniyor.

---

## Henüz yapılmayanlar
- Bölüm silme (içindekilerle birlikte, öğrencilerin bölüm bilgisi boşalacak şekilde).
- Notun ilk sayfasının önizlemesi (not sayfasında şu an sadece görsel bir yer tutucu var).
- Deploy (Render + MySQL uyumlu bulut veritabanı; resimler ve not dosyaları için bulut depolama).
