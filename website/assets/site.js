// AffKeep website: download links from the latest GitHub release, OS detection,
// screen tabs and the calendar illustration. Works without JS too: every download
// button falls back to the GitHub Releases page.
(function () {
  "use strict";
  var REPO = "underprojects/affkeep";
  var LANG = (document.documentElement.lang || "en").slice(0, 2);
  var I18N = {
    en: { dlFor: "Download for ", latest: "Latest version: ", released: ", released ", notes: "Release notes", payout: ["payout", "payouts", "payouts"], days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], locale: "en-US" },
    es: { dlFor: "Descargar para ", latest: "Última versión: ", released: ", publicada el ", notes: "Novedades", payout: ["pago", "pagos", "pagos"], days: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], locale: "es-ES" },
    ru: { dlFor: "Скачать для ", latest: "Последняя версия: ", released: ", вышла ", notes: "Что нового", payout: ["выплата", "выплаты", "выплат"], days: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"], locale: "ru-RU" }
  };
  var L = I18N[LANG] || I18N.en;
  function plural(n) {
    var f = L.payout;
    if (LANG !== "ru") return n === 1 ? f[0] : f[1];
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return f[0];
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return f[1];
    return f[2];
  }
  var RELEASES = "https://github.com/" + REPO + "/releases/latest";

  // ---- OS detection ----
  function detectOS() {
    var ua = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    var s = (ua + " " + navigator.userAgent).toLowerCase();
    if (s.indexOf("win") > -1) return "windows";
    if (s.indexOf("mac") > -1 && s.indexOf("iphone") < 0 && s.indexOf("ipad") < 0) return "mac";
    if (s.indexOf("android") > -1 || s.indexOf("iphone") > -1 || s.indexOf("ipad") > -1) return "mobile";
    if (s.indexOf("linux") > -1 || s.indexOf("x11") > -1) return "linux";
    return "";
  }
  var os = detectOS();
  var names = { windows: "Windows", mac: "macOS", linux: "Linux" };

  var label = document.querySelector("[data-dl-label]");
  if (label && names[os]) label.textContent = L.dlFor + names[os];
  var card = document.querySelector('.dl [data-os="' + os + '"]');
  if (card) card.classList.add("me");

  // ---- Latest release assets ----
  var matchers = {
    "win-exe": /_x64-setup\.exe$/i,
    "win-msi": /_x64_.*\.msi$/i,
    "mac-arm": /_aarch64\.dmg$/i,
    "mac-intel": /_x64\.dmg$/i,
    "linux-appimage": /_amd64\.AppImage$/i,
    "linux-deb": /_amd64\.deb$/i,
    "linux-rpm": /\.x86_64\.rpm$/i
  };
  var primaryAsset = { windows: "win-exe", mac: "mac-arm", linux: "linux-appimage" };

  function applyRelease(rel) {
    if (!rel || !rel.assets) return;
    var found = {};
    rel.assets.forEach(function (a) {
      for (var k in matchers) {
        if (!found[k] && matchers[k].test(a.name)) found[k] = a.browser_download_url;
      }
    });
    Object.keys(found).forEach(function (k) {
      document.querySelectorAll('[data-asset="' + k + '"]').forEach(function (el) {
        el.href = found[k];
      });
    });
    var ver = document.querySelector("[data-version]");
    if (ver && rel.tag_name) {
      var d = rel.published_at ? new Date(rel.published_at).toLocaleDateString(L.locale, { year: "numeric", month: "long", day: "numeric" }) : "";
      ver.innerHTML = "";
      ver.append(L.latest);
      var b = document.createElement("b");
      b.textContent = rel.tag_name;
      ver.append(b);
      if (d) ver.append(L.released + d + ". ");
      var a = document.createElement("a");
      a.href = rel.html_url || RELEASES;
      a.rel = "noopener";
      a.textContent = L.notes;
      ver.append(a);
    }
  }

  var CACHE_KEY = "affkeep-release";
  try {
    var cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
    if (cached) applyRelease(cached);
  } catch (e) {}
  if (window.fetch) {
    fetch("https://api.github.com/repos/" + REPO + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rel) {
        if (!rel) return;
        var slim = { tag_name: rel.tag_name, html_url: rel.html_url, published_at: rel.published_at, assets: (rel.assets || []).map(function (a) { return { name: a.name, browser_download_url: a.browser_download_url }; }) };
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(slim)); } catch (e) {}
        applyRelease(slim);
      })
      .catch(function () {});
  }

  // Hero button: scroll to the download section (the user picks the exact file there).
  var heroBtn = document.querySelector("[data-dl-primary]");
  if (heroBtn && primaryAsset[os]) {
    heroBtn.addEventListener("click", function () {
      var el = document.querySelector('[data-asset="' + primaryAsset[os] + '"]');
      if (el) setTimeout(function () { el.focus({ preventScroll: true }); }, 500);
    });
  }

  // ---- Tabs ----
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[role="tab"]'));
  function select(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      var p = document.getElementById(t.getAttribute("aria-controls"));
      if (p) p.hidden = !on;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { select(t); });
    t.addEventListener("keydown", function (e) {
      var n = null;
      if (e.key === "ArrowRight") n = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft") n = tabs[(i - 1 + tabs.length) % tabs.length];
      if (n) { e.preventDefault(); select(n); n.focus(); }
    });
  });

  // ---- Calendar illustration (December 2026 starts on a Tuesday) ----
  var cal = document.querySelector("[data-cal]");
  if (cal) {
    var days = L.days;
    var data = {
      1: [["green", 4], ["red", 1]], 5: [["green", 2]], 8: [["green", 1], ["blue", 1]],
      10: [["blue", 2]], 13: [["amber", 2], ["blue", 1]], 15: [["amber", 5], ["gray", 3], ["blue", 2]],
      18: [["gray", 2]], 20: [["gray", 1]], 22: [["gray", 3]], 25: [["gray", 1]], 28: [["gray", 2]], 31: [["gray", 4]]
    };
    var html = days.map(function (d) { return '<div class="dn">' + d + "</div>"; }).join("");
    html += '<div class="c out">30</div>';
    for (var d = 1; d <= 31; d++) {
      var items = data[d] || [];
      var total = items.reduce(function (s, x) { return s + x[1]; }, 0);
      var cls = "c" + (d === 13 ? " today" : "") + (d === 15 ? " sel" : "");
      var bar = items.length ? '<div class="bar">' + items.map(function (x) { return '<i class="s-' + x[0] + '" style="flex:' + x[1] + '"></i>'; }).join("") + "</div>" : "";
      html += '<div class="' + cls + '"><b>' + d + "</b>" + (total ? '<span class="cnt">' + total + " " + plural(total) + "</span>" : "") + bar + "</div>";
    }
    html += '<div class="c out">1</div><div class="c out">2</div><div class="c out">3</div>';
    cal.innerHTML = html;
  }

  var y = document.querySelector("[data-year]");
  if (y) y.textContent = String(new Date().getFullYear());

  // ---- language menu: close on outside click or Escape ----
  var langs = document.querySelector("details.langs");
  if (langs) {
    document.addEventListener("click", function (e) {
      if (langs.open && !langs.contains(e.target)) langs.open = false;
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && langs.open) { langs.open = false; langs.querySelector("summary").focus(); }
    });
  }
})();
