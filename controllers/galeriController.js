const slugify = require("slugify");
const { Afis } = require("../models/iliskiler");
const { turleriListele } = require("../helpers/afisTur");

// "Tiyatro" → "tiyatro" (adreste kullanmak için)
const tureGoreSlug = (tur) => slugify(tur, { lower: true, strict: true });

// GET /galeri?tur=tiyatro
exports.liste = async (req, res, next) => {
    try {
        // Bütün afişler, yaklaşan etkinlik önce
        const afisler = await Afis.findAll({ order: [["tarih", "ASC"], ["id", "ASC"]], raw: true });

        const turler = turleriListele(afisler);
        const secili = turler.find(t => tureGoreSlug(t) === req.query.tur) || null;

        res.render("galeri", {
            title: "Galeri",
            afisler: afisler.filter(a => !secili || a.tur === secili),
            turler: turler,
            secili: secili,
            tureGoreSlug: tureGoreSlug
        });
    } catch (err) {
        next(err);
    }
};
