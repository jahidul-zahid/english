/* Day pages: if an MP3 does not exist yet, show a "Hear it" button that speaks the sentence with the device's US voice. */
(function () {
  if (!window.speechSynthesis) return;
  var voices = [];
  var load = function () { voices = speechSynthesis.getVoices() || []; };
  load(); speechSynthesis.onvoiceschanged = load;
  function speak(t) {
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(t); u.lang = "en-US"; u.rate = 0.85;
    var v = voices.filter(function (x) { return /en[-_]US/i.test(x.lang); })[0]; if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  document.querySelectorAll("article.lesson").forEach(function (a) {
    var au = a.querySelector("audio"), nat = a.querySelector(".natural"), src = au && au.querySelector("source");
    if (!au || !nat || !src) return;
    var c = nat.cloneNode(true), l = c.querySelector(".label"); if (l) l.remove();
    var text = c.textContent.split(" / ")[0].replace(/\(.*?\)/g, "").replace(/[“”]/g, "").trim();
    var label = au.previousElementSibling;
    var btn = document.createElement("button");
    btn.className = "say say-lg"; btn.textContent = "▶ Hear it (device voice)"; btn.style.display = "none";
    btn.onclick = function () { speak(text); };
    au.parentNode.insertBefore(btn, au.nextSibling);
    fetch(src.getAttribute("src"), { method: "HEAD" }).then(function (r) {
      if (!r.ok) throw 0;
    }).catch(function () {
      au.style.display = "none"; if (label && /Audio/.test(label.textContent)) label.style.display = "none"; btn.style.display = "inline-block";
    });
  });
})();
