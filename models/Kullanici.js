const { DataTypes, Op } = require("sequelize");
const bcrypt = require("bcryptjs");
const { sequelize } = require("../config/database");
const slugUret = require("../helpers/slug");

// Her alan, dummy.js'deki kullanıcı nesnesinin bir özelliğine karşılık geliyor
const Kullanici = sequelize.define("Kullanici", {
    ad: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
    },
    slug: {
        type: DataTypes.STRING(80),    // profil adresi: /kullanici/kubra-basimoglu (hook ile otomatik)
        allowNull: true,
        unique: true
    },
    email: {
        type: DataTypes.STRING(120),
        allowNull: false,
        unique: true
    },
    sifre: {
        type: DataTypes.STRING(100),   // bcrypt ile hash'lenmiş şifre
        allowNull: false
    },
    rol: {
        type: DataTypes.ENUM("ogrenci", "moderator", "admin"),
        defaultValue: "ogrenci"
    },
    kurucu: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    puan: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    bolumId: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    sinif: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    profilFoto: {
        type: DataTypes.STRING(255),
        allowNull: true
    }
}, {
    tableName: "kullanicilar",

    // ===== HOOK'LAR =====
    // Hook: model bir işlem yapmadan hemen önce ya da sonra KENDİLİĞİNDEN çalışan fonksiyon.
    // Kural modelin içinde tek yerde duruyor; hangi controller kaydederse kaydetsin uygulanıyor.
    hooks: {
        // Kaydetmeden hemen önce çalışır (yeni kayıt da güncelleme de)
        beforeSave: async (kisi) => {
            // 1) Slug: yeni kullanıcıysa, adı değiştiyse ya da slug'ı yoksa üret
            //    "Kübra Başımoğlu" → "kubra-basimoglu" (aynısı varsa "-2", "-3"...)
            //    (beforeValidate yerine burada: güncellemede Sequelize, beforeSave'de değişen
            //     alanları da kaydeder; daha önceki hook'ta değişenleri kaydetmez)
            if (kisi.ad && (!kisi.slug || kisi.changed("ad"))) {
                const kosul = kisi.id ? { id: { [Op.ne]: kisi.id } } : {};   // kendi slug'ı hariç
                const digerleri = (await Kullanici.findAll({ where: kosul, attributes: ["slug"], raw: true }))
                    .map(k => k.slug)
                    .filter(Boolean);

                // Ad sadece işaretlerden oluşuyorsa (slug boş çıkarsa) "kullanici" kullanılır
                kisi.slug = slugUret(kisi.ad, digerleri) || slugUret("kullanici", digerleri);
            }

            // 2) Şifre: yeni girildiyse ya da değiştiyse bcrypt ile hash'le
            //    Controller'lar şifreyi düz haliyle verir; veritabanına her zaman hash'i yazılır.
            if (kisi.changed("sifre")) {
                kisi.sifre = await bcrypt.hash(kisi.sifre, 10);
            }
        }
    }
});

module.exports = Kullanici;