// AirControl website: shared behaviour for every page.
(function () {
    "use strict";

    const cfg = window.AIRCONTROL_SITE || {};
    const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
    const money = (n) => (cfg.currencySymbol || "$") + (Number.isInteger(n) ? String(n) : n.toFixed(2));

    // ---------- settings from config.js ----------
    $$("[data-cfg]").forEach((el) => {
        const value = cfg[el.dataset.cfg];
        if (value !== undefined && value !== null && value !== "") el.textContent = value;
    });
    $$("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });

    const monthly = Number(cfg.priceMonthly);
    const yearly = Number(cfg.priceYearly);
    if (monthly > 0 && yearly > 0) {
        const perMonth = Math.round((yearly / 12) * 100) / 100;
        const save = Math.floor((1 - yearly / (monthly * 12)) * 100);
        $$("[data-price]").forEach((el) => {
            const kind = el.dataset.price;
            if (kind === "monthly") el.textContent = money(monthly);
            if (kind === "yearly") el.textContent = money(yearly);
            if (kind === "yearly-per-month") el.textContent = money(perMonth);
            if (kind === "save") {
                if (save > 0) el.textContent = "Save " + save + "%";
                else el.hidden = true;
            }
        });
    }

    // Buy buttons: Gumroad checkout when configured, otherwise the free trial.
    $$("[data-buy]").forEach((el) => {
        const url = el.dataset.buy === "yearly" ? cfg.checkoutYearly : cfg.checkoutMonthly;
        if (url && /^https:\/\//i.test(url)) {
            el.href = url;
            el.target = "_blank";
            el.rel = "noopener";
        } else {
            el.href = /download\.html$/i.test(location.pathname) ? "#main" : "download.html";
            el.title = "Checkout opens soon. Start with the free trial.";
        }
    });

    // Download buttons.
    const downloadUrl = cfg.downloadUrl && /^https:\/\//i.test(cfg.downloadUrl) ? cfg.downloadUrl : "downloads/AirControl-Setup.exe";
    $$("[data-download]").forEach((el) => { el.href = downloadUrl; });

    // Support email links.
    $$("[data-mail]").forEach((el) => {
        if (cfg.supportEmail) {
            el.href = "mailto:" + cfg.supportEmail;
            if (el.dataset.mail === "show") el.textContent = cfg.supportEmail;
        } else {
            el.href = "index.html#faq";
        }
    });

    // SmartScreen help only while the installer is unsigned.
    if (cfg.signedInstaller) $$("[data-unsigned]").forEach((el) => { el.hidden = true; });

    // ---------- header ----------
    const header = document.querySelector(".site-header");
    const menuButton = document.getElementById("menuButton");
    const onScroll = () => {
        if (header) header.classList.toggle("scrolled", window.scrollY > 10);
        const mobileCta = document.getElementById("mobileCta");
        if (mobileCta) {
            const pricing = document.getElementById("pricing");
            const nearPricing = pricing && pricing.getBoundingClientRect().top < window.innerHeight && pricing.getBoundingClientRect().bottom > 0;
            mobileCta.classList.toggle("show", window.scrollY > 700 && !nearPricing);
        }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    if (menuButton && header) {
        menuButton.addEventListener("click", () => {
            const open = header.classList.toggle("open");
            menuButton.setAttribute("aria-expanded", String(open));
        });
        $$(".nav-links a").forEach((a) => a.addEventListener("click", () => {
            header.classList.remove("open");
            menuButton.setAttribute("aria-expanded", "false");
        }));
    }

    // ---------- reveal on scroll ----------
    const reveals = $$(".reveal, .showcase");
    if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("in-view");
                    io.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
        reveals.forEach((el) => io.observe(el));
    } else {
        reveals.forEach((el) => el.classList.add("in-view"));
    }

    // ---------- download page: Windows check ----------
    const osWarning = document.getElementById("osWarning");
    if (osWarning) {
        const ua = navigator.userAgent || "";
        const isWindows = /Windows/i.test(ua);
        const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
        if (!isWindows) {
            osWarning.hidden = false;
            const text = document.getElementById("osWarningText");
            if (text) {
                text.textContent = isMobile
                    ? "You're on a phone or tablet. AirControl is a Windows PC app: send yourself this link and open it on your computer."
                    : "AirControl is for Windows 10 and 11 PCs. Open this page on your Windows computer to install it.";
            }
        }
        const pageUrl = location.href.split("#")[0];
        const title = "AirControl for Windows";
        const email = document.getElementById("emailLink");
        const whatsapp = document.getElementById("whatsappLink");
        const share = document.getElementById("shareLink");
        if (email) email.href = "mailto:?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent("Open this on your PC: " + pageUrl);
        if (whatsapp) whatsapp.href = "https://wa.me/?text=" + encodeURIComponent(title + ": " + pageUrl);
        if (share && navigator.share) {
            share.hidden = false;
            // Closing the share sheet without choosing anything is not an error.
            share.addEventListener("click", () => navigator.share({ title, url: pageUrl }).catch(() => {}));
        }
        const copy = document.getElementById("copyLink");
        if (copy) {
            copy.addEventListener("click", async () => {
                try {
                    await navigator.clipboard.writeText(pageUrl);
                    copy.textContent = "Link copied";
                } catch (e) {
                    copy.textContent = pageUrl;
                }
            });
        }
    }
})();
