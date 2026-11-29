const { Not, Kullanici, Ders } = require("../models/iliskiler");

// Sadece yayındaki notlar için kullanılacak koşul
const ONAYLI = { durum: "onaylandi" };

// Notları; yükleyen kişinin adı ve ders bilgisiyle birlikte düz nesne olarak verir
//   kosul: hangi notlar (ör. { ...ONAYLI, dersId: 2 }), limit: en fazla kaç not
const notOzetleri = async (kosul = {}, limit) => {
    const kayitlar = await Not.findAll({
        where: kosul,
        include: [
            { model: Kullanici, as: "yukleyenKisi", attributes: ["ad"] },
            { model: Ders, as: "ders", attributes: ["id", "ad", "slug", "bolumId"] }
        ],
        order: [["tarih", "DESC"], ["id", "DESC"]],
        limit: limit
    });

    return kayitlar.map(n => ({
        id: n.id,
        dersId: n.dersId,
        baslik: n.baslik,
        slug: n.slug,
        aciklama: n.aciklama,
        tur: n.tur,
        dosyaTuru: n.dosyaTuru,
        sayfaSayisi: n.sayfaSayisi,
        tarih: n.tarih,
        indirme: n.indirme,
        begeni: n.begeni,
        durum: n.durum,
        dosya: n.dosya,
        kullaniciId: n.kullaniciId,
        yukleyen: n.yukleyenKisi ? n.yukleyenKisi.ad : "Silinmiş kullanıcı",
        ders: n.ders ? n.ders.get({ plain: true }) : null
    }));
};

module.exports = { ONAYLI, notOzetleri };
