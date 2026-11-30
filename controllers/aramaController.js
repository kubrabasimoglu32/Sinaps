const { Op } = require("sequelize");
const { Ders, Bolum } = require("../models/iliskiler");
const { ONAYLI, notOzetleri } = require("../helpers/notListesi");
const { soruOzetleri } = require("../helpers/soruListesi");

const EN_AZ = 2;      // en az kaç karakterle arama yapılır
const LIMIT = 20;     // her gruptan en fazla kaç sonuç

// LIKE için arama kalıbı: "%kelime%"
// Kullanıcının yazdığı % ve _ işaretleri LIKE'ta "her şey" anlamına geldiği için başlarına \ eklenir,
// böylece normal karakter gibi aranırlar ("%" yazan herkes bütün kayıtları getiremez)
const likeKalibi = (metin) => `%${metin.replace(/[\\%_]/g, (k) => "\\" + k)}%`;

// ===== ARAMA: GET /ara?q=... =====
// Notlarda (sadece onaylılar), sorularda ve derslerde arar.
// Veritabanı "utf8mb4_turkish_ci" olduğu için büyük/küçük harf ve İ/ı farkı sorun olmaz.
exports.ara = async (req, res, next) => {
    try {
        const q = (req.query.q || "").trim().slice(0, 100);
        let sonuc = null;

        if (q.length >= EN_AZ) {
            const kalip = likeKalibi(q);
            const icinde = (...alanlar) => ({ [Op.or]: alanlar.map(a => ({ [a]: { [Op.like]: kalip } })) });

            const [notlar, sorular, dersler, bolumler] = await Promise.all([
                notOzetleri({ ...ONAYLI, ...icinde("baslik", "aciklama") }, LIMIT),
                soruOzetleri(icinde("baslik", "icerik"), LIMIT),
                Ders.findAll({ where: icinde("ad"), order: [["ad", "ASC"]], limit: LIMIT, raw: true }),
                Bolum.findAll({ raw: true })
            ]);

            sonuc = {
                notlar: notlar,
                sorular: sorular,
                dersler: dersler.map(d => ({ ...d, bolum: bolumler.find(b => b.id === d.bolumId) }))
            };
            sonuc.toplam = sonuc.notlar.length + sonuc.sorular.length + sonuc.dersler.length;
        }

        res.render("ara", {
            title: q ? `"${q}" araması` : "Ara",
            q: q,
            kisa: q.length > 0 && q.length < EN_AZ,
            sonuc: sonuc
        });
    } catch (err) {
        next(err);
    }
};
