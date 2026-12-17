/* Pronunciation Lab helpers: device voice (speechSynthesis), progress checkboxes, voice recorder */
(function () {
  var voices = [];
  function loadVoices() { voices = (window.speechSynthesis && speechSynthesis.getVoices()) || []; }
  if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  var slug = function (t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80); };
  function deviceVoice(t) {
    if (!window.speechSynthesis) return alert("Your browser can't speak text. Use the US ↗ links.");
    speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(t); u.lang = "en-US"; u.rate = 0.85;
    var v = voices.filter(function (x) { return /en[-_]US/i.test(x.lang); })[0]; if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  var current = null;
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".say");
    if (!b) return;
    var t = b.getAttribute("data-t");
    if (current) { current.pause(); current = null; }
    var a = new Audio("audio/lab/" + slug(t) + ".mp3"); current = a;
    a.onerror = function () { deviceVoice(t); };
    a.play().catch(function () { deviceVoice(t); });
  });

  var KEY = "lab_done", boxes = document.querySelectorAll("input[data-step]");
  var done = []; try { done = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) {}
  function count() {
    var n = document.querySelectorAll("input[data-step]:checked").length;
    var el = document.getElementById("progress"); if (el) el.textContent = n + " / " + boxes.length + " steps done";
  }
  boxes.forEach(function (c) {
    c.checked = done.indexOf(c.getAttribute("data-step")) > -1;
    c.addEventListener("change", function () {
      var arr = []; document.querySelectorAll("input[data-step]:checked").forEach(function (x) { arr.push(x.getAttribute("data-step")); });
      try { localStorage.setItem(KEY, JSON.stringify(arr)); } catch (e) {}
      count();
    });
  });
  count();

  var go = document.getElementById("rec-go"), play = document.getElementById("rec-play"), st = document.getElementById("rec-st");
  var rec = null, chunks = [], url = null, audio = null;
  go.onclick = function () {
    if (rec && rec.state === "recording") { rec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { st.textContent = "Recording isn't supported here."; return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })); audio = new Audio(url);
        go.textContent = "🎙️ Record"; play.disabled = false; st.textContent = "Saved. Tap ▶ to listen.";
      };
      rec.start(); go.textContent = "⏹ Stop"; st.textContent = "Recording…";
    }).catch(function () { st.textContent = "Microphone blocked. Allow it in browser settings."; });
  };
  play.onclick = function () { if (audio) { audio.currentTime = 0; audio.play(); } };
})();
