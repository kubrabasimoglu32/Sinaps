// =====================================================================
// SİNAPS – bütün sayfalarda çalışan küçük yardımcılar
//   1) Uyarılar: kapatma düğmesi, bir süre sonra kendiliğinden kaybolma,
//      adresteki ?durum=... kısmını temizleme
//   2) Onay penceresi: data-onay="..." olan formlar göndermeden önce sorar
//   3) Sebep penceresi: data-sebep-iste olan formlar (not reddetme) sebep sorar
// head.ejs içinde "defer" ile yüklenir: sayfa tamamen okunduktan sonra çalışır.
// =====================================================================

(function () {

    // ---------- 1) UYARILAR ----------
    const SURE = { success: 4000, info: 6000, warning: 8000, danger: 8000 };

    document.querySelectorAll(".alert").forEach((uyari) => {
        if (uyari.closest(".modal")) return;   // pencerelerin içindekilere dokunma

        // Kapatma düğmesi (✕)
        if (!uyari.querySelector(".btn-close")) {
            uyari.classList.add("alert-dismissible");
            const kapat = document.createElement("button");
            kapat.type = "button";
            kapat.className = "btn-close";
            kapat.setAttribute("aria-label", "Kapat");
            kapat.addEventListener("click", () => kaybol(uyari));
            uyari.appendChild(kapat);
        }

        // Türüne göre bir süre sonra kaybolsun
        const tur = Object.keys(SURE).find((t) => uyari.classList.contains("alert-" + t)) || "info";
        setTimeout(() => kaybol(uyari), SURE[tur]);
    });

    function kaybol(uyari) {
        uyari.style.transition = "opacity .5s";
        uyari.style.opacity = "0";
        setTimeout(() => uyari.remove(), 500);
    }

    // Mesaj adresteki ?durum=... ile geliyor. Gösterildikten sonra adresten silinir:
    // böylece sayfa yenilenince ya da adres çubuğundan tekrar açılınca eski uyarı çıkmaz.
    const adres = new URL(window.location.href);
    if (adres.searchParams.has("durum")) {
        adres.searchParams.delete("durum");
        history.replaceState(null, "", adres.pathname + adres.search + adres.hash);
    }

    // ---------- Ortak pencere (Bootstrap modal) ----------
    // Bootstrap'in JavaScript'i yüklenmemişse tarayıcının kendi kutusuna geri düşer
    const bootstrapVar = () => typeof bootstrap !== "undefined" && bootstrap.Modal;

    function pencereOlustur(icerikHtml, onayYazisi) {
        const kutu = document.createElement("div");
        kutu.className = "modal fade";
        kutu.tabIndex = -1;
        kutu.innerHTML = `
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content">
                    <div class="modal-body pt-4">${icerikHtml}</div>
                    <div class="modal-footer border-0">
                        <button type="button" class="btn btn-light" data-bs-dismiss="modal">Vazgeç</button>
                        <button type="button" class="btn btn-danger" data-onayla>${onayYazisi}</button>
                    </div>
                </div>
            </div>`;
        document.body.appendChild(kutu);
        kutu.addEventListener("hidden.bs.modal", () => kutu.remove());
        return kutu;
    }

    // Metni HTML olarak değil düz yazı olarak koymak için (XSS önlemi)
    const guvenli = (metin) => {
        const d = document.createElement("div");
        d.textContent = metin;
        return d.innerHTML;
    };

    // ---------- 2) ONAY PENCERESİ: <form data-onay="Silinsin mi?"> ----------
    document.querySelectorAll("form[data-onay]").forEach((form) => {
        form.addEventListener("submit", (olay) => {
            if (form.dataset.onaylandi) return;          // onaylandıysa normal gönderilsin
            olay.preventDefault();

            const mesaj = form.dataset.onay;
            if (!bootstrapVar()) {
                if (confirm(mesaj)) { form.dataset.onaylandi = "1"; form.submit(); }
                return;
            }

            const kutu = pencereOlustur(
                `<div class="d-flex gap-3 align-items-start">
                    <i class="bi bi-exclamation-triangle text-danger fs-3"></i>
                    <p class="mb-0 mt-1">${guvenli(mesaj)}</p>
                 </div>`,
                form.dataset.onayDugmesi || "Evet, sil"
            );
            const pencere = new bootstrap.Modal(kutu);
            kutu.querySelector("[data-onayla]").addEventListener("click", () => {
                form.dataset.onaylandi = "1";
                pencere.hide();
                form.submit();
            });
            pencere.show();
        });
    });

    // ---------- 3) SEBEP PENCERESİ: <form data-sebep-iste> ----------
    // Formun içinde gizli "sebep" ve "aciklama" alanları olmalı; pencere onları doldurur.
    const SEBEPLER = ["Okunaksız", "Derse uygun değil", "Kopya içerik", "Eksik ya da yetersiz", "Diğer"];

    document.querySelectorAll("form[data-sebep-iste]").forEach((form) => {
        form.addEventListener("submit", (olay) => {
            if (form.dataset.onaylandi) return;
            olay.preventDefault();

            if (!bootstrapVar()) {   // yedek: sebepsiz reddetmek yerine "Diğer"
                if (confirm("Not reddedilsin mi?")) { form.sebep.value = "Diğer"; form.dataset.onaylandi = "1"; form.submit(); }
                return;
            }

            const secenekler = SEBEPLER.map((s) => `<option>${s}</option>`).join("");
            const kutu = pencereOlustur(
                `<h6 class="mb-3">${guvenli(form.dataset.sebepIste || "Not reddedilsin mi?")}</h6>
                 <label class="form-label">Sebep</label>
                 <select class="form-select mb-3" data-sebep>${secenekler}</select>
                 <label class="form-label">Açıklama <span class="soluk">(isteğe bağlı)</span></label>
                 <textarea class="form-control" rows="2" maxlength="120" data-aciklama></textarea>
                 <div class="form-text">Öğrenci bunu puan geçmişinde görür.</div>`,
                "Reddet"
            );
            const pencere = new bootstrap.Modal(kutu);
            kutu.querySelector("[data-onayla]").addEventListener("click", () => {
                form.sebep.value = kutu.querySelector("[data-sebep]").value;
                form.aciklama.value = kutu.querySelector("[data-aciklama]").value;
                form.dataset.onaylandi = "1";
                pencere.hide();
                form.submit();
            });
            pencere.show();
        });
    });
})();
