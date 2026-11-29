const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

// Yayındaki ve onay bekleyen notlar aynı tabloda; farkı "durum" alanı gösterir
const Not = sequelize.define("Not", {
    baslik: {
        type: DataTypes.STRING(200),
        allowNull: false
    },
    slug: {
        type: DataTypes.STRING(220),
        allowNull: false,
        unique: true
    },
    aciklama: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    tur: {
        type: DataTypes.STRING(50),          // "Özet", "Ders notu"...
        allowNull: false
    },
    dosyaTuru: {
        type: DataTypes.STRING(10),          // "PDF", "JPG", "PNG"
        allowNull: true
    },
    sayfaSayisi: {
        type: DataTypes.INTEGER,
        allowNull: true
    },
    tarih: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    indirme: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    begeni: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    durum: {
        type: DataTypes.ENUM("beklemede", "onaylandi"),
        defaultValue: "beklemede"
    },
    dosya: {
        type: DataTypes.STRING(255),         // sunucudaki dosya adı (not yükleme özelliğinde dolacak)
        allowNull: true
    }
}, {
    tableName: "notlar"
});

module.exports = Not;
