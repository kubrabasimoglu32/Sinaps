const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

// Kim hangi notu indirdi? Her kişi-not çifti için tek satır.
// ucretli: bu indirme bir hak harcadı mı? (kendi notu, admin/moderatör → harcamaz)
const Indirme = sequelize.define("Indirme", {
    ucretli: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    }
}, {
    tableName: "indirmeler",
    indexes: [
        // Aynı kişi aynı notu iki kez kaydedemesin (ikinci indirme hak harcamaz, sayaç da artmaz)
        { unique: true, fields: ["kullaniciId", "notId"] }
    ]
});

module.exports = Indirme;
