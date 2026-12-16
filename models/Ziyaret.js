const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

// Ziyaretçi sayacı: her IP için GÜNDE BİR satır
// IP'nin kendisi değil, geri çevrilemeyen özeti (hash) tutulur (KVKK: IP kişisel veridir)
const Ziyaret = sequelize.define("Ziyaret", {
    ipOzeti: {
        type: DataTypes.STRING(64),      // SHA-256 özeti: 64 karakter
        allowNull: false
    },
    gun: {
        type: DataTypes.DATEONLY,        // "2026-12-16" (Türkiye saatine göre)
        allowNull: false
    }
}, {
    tableName: "ziyaretler",
    indexes: [
        // Aynı IP aynı gün iki kez kaydedilemez
        { unique: true, fields: ["ipOzeti", "gun"] }
    ]
});

module.exports = Ziyaret;
