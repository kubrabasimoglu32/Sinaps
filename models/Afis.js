const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const Afis = sequelize.define("Afis", {
    baslik: {
        type: DataTypes.STRING(200),
        allowNull: false
    },
    tur: {
        type: DataTypes.STRING(50),      // serbest metin: Söyleşi, Yarışma, Tiyatro...
        allowNull: false
    },
    tarih: {
        type: DataTypes.DATEONLY,        // etkinliğin tarihi
        allowNull: false
    },
    aciklama: {
        type: DataTypes.TEXT,
        allowNull: true
    },
    dosya: {
        type: DataTypes.STRING(255),     // "/static/uploads/galeri/123.jpg"
        allowNull: true
    }
}, {
    tableName: "afisler"
});

module.exports = Afis;
