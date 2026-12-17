/* Master navbar. Pages must be named Day_01_English_Speaking_Practice.html, Day_02_..., etc.
   TO ADD A NEW DAY: create the new file, then change LAST_DAY below. Nothing else. */
(function () {
  var LAST_DAY = 4;
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var file = function (n) { return "Day_" + pad(n) + "_English_Speaking_Practice.html"; };
  var m = location.pathname.match(/Day_(\d+)_/i);
  var onLab = /Pronunciation_Lab/i.test(location.pathname);
  var current = onLab ? 0 : (m ? parseInt(m[1], 10) : 1);

  var days = "";
  for (var i = 1; i <= LAST_DAY; i++) {
    days += '<a href="' + file(i) + '"' + (i === current ? ' class="active" aria-current="page"' : "") + ">Day " + pad(i) + "</a>";
  }
  var nav = document.createElement("nav");
  nav.className = "daynav";
  nav.setAttribute("aria-label", "Day navigation");
  nav.innerHTML =
    '<div class="daynav-in"><span class="daynav-brand">English Practice</span>' +
    '<a class="daynav-step' + (current <= 1 ? " off" : "") + '" href="' + file(Math.max(1, current - 1)) + '">← Prev</a>' +
    '<div class="daynav-days">' + days + "</div>" +
    '<a class="daynav-step' + (current >= LAST_DAY ? " off" : "") + '" href="' + file(Math.min(LAST_DAY, current + 1)) + '">Next →</a></div>';
  document.body.insertBefore(nav, document.body.firstChild);
  var hidden = false; try { hidden = localStorage.getItem("pron_hide") === "1"; } catch (e) {}
  document.body.classList.toggle("hide-pron", hidden);
  var tg = document.createElement("a");
  tg.id = "pronToggle"; tg.href = "#"; tg.className = "daynav-step"; tg.textContent = hidden ? "🔊 Off" : "🔊 On";
  tg.title = "Show or hide pronunciation guides";
  tg.onclick = function (e) {
    e.preventDefault();
    var h = document.body.classList.toggle("hide-pron");
    tg.textContent = h ? "🔊 Off" : "🔊 On";
    try { localStorage.setItem("pron_hide", h ? "1" : "0"); } catch (x) {}
  };
  nav.querySelector(".daynav-in").appendChild(tg);
  var lab = document.createElement("a");
  lab.href = "Pronunciation_Lab.html"; lab.className = "daynav-step"; lab.textContent = "🗣️ Lab";
  if (onLab) { lab.style.background = "#315da8"; lab.style.color = "#fff"; }
  nav.querySelector(".daynav-in").appendChild(lab);
  var a = nav.querySelector(".daynav-days a.active");
  if (a && a.scrollIntoView) a.scrollIntoView({ inline: "center", block: "nearest" });
})();

/* Register the service worker so the site can be installed and work offline */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
}

/* Load the sentence checker panel on every page */
(function () { var s = document.createElement("script"); s.src = "checker.js"; document.body.appendChild(s); })();

/* Device-voice fallback for lesson audio */
(function () { if (document.querySelector("article.lesson")) { var s = document.createElement("script"); s.src = "speak.js"; document.body.appendChild(s); } })();
