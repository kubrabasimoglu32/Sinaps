const Kullanici = require("./Kullanici");
const Soru = require("./Soru");
const Cevap = require("./Cevap");
const PuanHareketi = require("./PuanHareketi");
const Bolum = require("./Bolum");
const Ders = require("./Ders");
const Duyuru = require("./Duyuru");
const Afis = require("./Afis");
const Not = require("./Not");
const Indirme = require("./Indirme");
const Ziyaret = require("./Ziyaret");   // ziyaretçi sayacı (başka tabloya bağlı değil)

// Bir bölümün çok dersi olabilir, bir ders bir bölüme aittir
Bolum.hasMany(Ders, { foreignKey: { name: "bolumId", allowNull: false }, onDelete: "CASCADE" });
Ders.belongsTo(Bolum, { foreignKey: "bolumId" });

// Bir dersin çok sorusu olabilir
// (constraints: false → eski tablolara veritabanı kısıtı eklenmez, bağlantı sadece kodda kurulur)
// as: "ders" → Sequelize "Ders" adını çoğul sanıp "Der" yapmasın diye adı biz veriyoruz
Ders.hasMany(Soru, { foreignKey: "dersId", constraints: false });
Soru.belongsTo(Ders, { as: "ders", foreignKey: "dersId", constraints: false });

// Bir kullanıcı bir bölümde okur
Bolum.hasMany(Kullanici, { foreignKey: "bolumId", constraints: false });
Kullanici.belongsTo(Bolum, { foreignKey: "bolumId", constraints: false });

// Bir kullanıcının çok duyurusu olabilir
// Yazan kullanıcı silinirse duyuru kalır, yazar alanı boşalır (SET NULL)
Kullanici.hasMany(Duyuru, { foreignKey: { name: "kullaniciId", allowNull: true }, onDelete: "SET NULL" });
Duyuru.belongsTo(Kullanici, { foreignKey: "kullaniciId" });

// Bir kullanıcı çok afiş ekleyebilir
// Ekleyen kullanıcı silinirse afiş kalır (SET NULL)
// as: "ekleyenKisi" → afişin kendi "ekleyen" bilgisiyle karışmasın diye
Kullanici.hasMany(Afis, { foreignKey: { name: "kullaniciId", allowNull: true }, onDelete: "SET NULL" });
Afis.belongsTo(Kullanici, { as: "ekleyenKisi", foreignKey: "kullaniciId" });

// Notlar: bir kullanıcı çok not yükleyebilir (kullanıcı silinirse notları da silinir),
// bir dersin çok notu olabilir
// as: "yukleyenKisi" ve "ders" → sayfaya giden "yukleyen" alanıyla karışmasın, "Ders" adı "Der" olmasın
Kullanici.hasMany(Not, { foreignKey: { name: "kullaniciId", allowNull: false }, onDelete: "CASCADE" });
Not.belongsTo(Kullanici, { as: "yukleyenKisi", foreignKey: "kullaniciId" });

Ders.hasMany(Not, { foreignKey: { name: "dersId", allowNull: false }, onDelete: "CASCADE" });
Not.belongsTo(Ders, { as: "ders", foreignKey: "dersId" });

// İndirme kayıtları: kullanıcı ya da not silinirse kayıtları da silinir
Kullanici.hasMany(Indirme, { foreignKey: { name: "kullaniciId", allowNull: false }, onDelete: "CASCADE" });
Indirme.belongsTo(Kullanici, { foreignKey: "kullaniciId" });
Not.hasMany(Indirme, { foreignKey: { name: "notId", allowNull: false }, onDelete: "CASCADE" });
Indirme.belongsTo(Not, { foreignKey: "notId" });

// Bir kullanıcının çok puan hareketi olabilir
Kullanici.hasMany(PuanHareketi, { foreignKey: { name: "kullaniciId", allowNull: false }, onDelete: "CASCADE" });
PuanHareketi.belongsTo(Kullanici, { foreignKey: "kullaniciId" });

// Bir kullanıcının çok sorusu ve çok cevabı olabilir
Kullanici.hasMany(Soru, { foreignKey: { name: "kullaniciId", allowNull: false }, onDelete: "CASCADE" });
Soru.belongsTo(Kullanici, { foreignKey: "kullaniciId" });

Kullanici.hasMany(Cevap, { foreignKey: { name: "kullaniciId", allowNull: false }, onDelete: "CASCADE" });
Cevap.belongsTo(Kullanici, { foreignKey: "kullaniciId" });

// Bir sorunun çok cevabı olabilir, bir cevap bir soruya aittir
Soru.hasMany(Cevap, { foreignKey: { name: "soruId", allowNull: false }, onDelete: "CASCADE" });
Cevap.belongsTo(Soru, { foreignKey: "soruId" });

// En iyi cevap bağlantısı: döngüsel olmasın diye veritabanı kısıtı koymuyoruz
Soru.belongsTo(Cevap, {
    as: "enIyiCevap",
    foreignKey: { name: "enIyiCevapId", allowNull: true },
    constraints: false
});

module.exports = { Kullanici, Soru, Cevap, PuanHareketi, Bolum, Ders, Duyuru, Afis, Not, Indirme, Ziyaret };
