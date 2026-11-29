const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const Duyuru = sequelize.define("Duyuru", {
    baslik: {
        type: DataTypes.STRING(200),
        allowNull: false
    },
    slug: {
        type: DataTypes.STRING(220),
        allowNull: false,
        unique: true
    },
    icerik: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    tarih: {
        type: DataTypes.DATEONLY,
        allowNull: false
    }
}, {
    tableName: "duyurular"
});

module.exports = Duyuru;
