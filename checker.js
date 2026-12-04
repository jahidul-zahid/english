/* Sentence Checker: type or speak a sentence, Gemini checks it. No backend.
   The API key is typed into the panel and kept only in THIS browser (localStorage). Never put it in the files. */
(function () {
  var API = "https://generativelanguage.googleapis.com/v1beta/models/";
  var DEFAULT_MODEL = "gemini-3.8-flash";   // editable in the panel if Google renames models
  var MAX_SECONDS = 60;
  var get = function (k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  var PROMPT =
    "You are a friendly American English speaking coach for a Bangladeshi software developer (Laravel). " +
    "He is practicing spoken English. If audio is given, first transcribe EXACTLY what he said, word for word, and do NOT fix grammar in the transcript. " +
    "Then check it. Only mark real errors, do not over-correct natural speech. " +
    "Reply with JSON only, with these keys: " +
    '"heard" (exact transcript or the typed sentence), "is_correct" (true/false), "corrected" (minimal fix, same meaning), ' +
    '"natural" (one natural General American version, or same as corrected), "reason" (one short, simple sentence explaining the main mistake, or empty), ' +
    '"pattern" (one of: plain verb after to/will/can, past tense, missing am/is/are/do/can, question word order, articles, word choice or translated phrase, sentence unfinished or too long, other, none), ' +
    '"fluency_note" (for audio only: pauses, restarts or unclear words; otherwise empty), ' +
    '"say_it" (how to pronounce the "natural" sentence in General American English, written for a Bangla speaker: mostly Bangla script, Latin letters only for sounds Bangla cannot show; wrap the stressed syllable of each content word in [square brackets]; show American flap T as ড, linking and reductions like ওয়ানা for want to), ' +
    '"pronunciation_feedback" (for audio only: 1 or 2 specific, kind tips about sounds that did not sound American, for example th, r, v/w, flap T, vowel length or word stress, written in simple Bangla mixed with English words; if unsure from the audio, say what to listen for. Empty for typed text).';

  // ---------- UI ----------
  var root = document.createElement("div");
  root.id = "chk";
  root.innerHTML =
    '<button id="chk-fab" aria-label="Open sentence checker">✍️ Check</button>' +
    '<aside id="chk-panel" aria-hidden="true">' +
    '<div class="chk-head"><strong>Sentence checker</strong><button id="chk-close" aria-label="Close">✕</button></div>' +
    '<details id="chk-set"><summary>⚙️ Settings</summary>' +
    '<label>Gemini API key<input id="chk-key" type="password" placeholder="Paste key from Google AI Studio" autocomplete="off"></label>' +
    '<label>Model<input id="chk-model" type="text"></label>' +
    '<button id="chk-save">Save</button><p class="chk-small">Saved only in this browser. Get a free key at aistudio.google.com/apikey</p></details>' +
    '<textarea id="chk-text" rows="3" placeholder="Type a sentence, or tap the mic and speak…"></textarea>' +
    '<div class="chk-row"><button id="chk-mic">🎤 Speak</button><button id="chk-go">Check</button></div>' +
    '<div id="chk-status" class="chk-small"></div><div id="chk-out"></div>' +
    '<details id="chk-hist"><summary>🗂️ History (<span id="chk-count">0</span>)</summary><div id="chk-list"></div>' +
    '<div class="chk-row"><button id="chk-export">Export</button><button id="chk-clear">Clear</button></div></details>' +
    "</aside>";
  document.body.appendChild(root);
  var $ = function (id) { return document.getElementById(id); };
  if (get("gem_model", "") === "gemini-2.5-flash") set("gem_model", DEFAULT_MODEL);   // migrate old saved model
  $("chk-key").value = get("gem_key", "");
  $("chk-model").value = get("gem_model", DEFAULT_MODEL);
  if (!get("gem_key", "")) $("chk-set").open = true;

  var open = function (v) { $("chk-panel").classList.toggle("open", v); $("chk-panel").setAttribute("aria-hidden", !v); };
  $("chk-fab").onclick = function () { open(!$("chk-panel").classList.contains("open")); };
  $("chk-close").onclick = function () { open(false); };
  $("chk-save").onclick = function () { set("gem_key", $("chk-key").value.trim()); set("gem_model", $("chk-model").value.trim() || DEFAULT_MODEL); status("Saved ✓"); $("chk-set").open = false; };
  var status = function (m) { $("chk-status").textContent = m || ""; };

  // ---------- history ----------
  var hist = function () { try { return JSON.parse(get("gem_hist", "[]")); } catch (e) { return []; } };
  var renderHist = function () {
    var h = hist();
    $("chk-count").textContent = h.length;
    $("chk-list").innerHTML = h.slice().reverse().slice(0, 40).map(function (x) {
      return '<div class="chk-h">' + (x.ok ? "✅" : "❌") + " " + esc(x.said) + (x.ok ? "" : " → <b>" + esc(x.fix) + "</b> <i>(" + esc(x.pattern) + ")</i>") + "</div>";
    }).join("");
  };
  $("chk-clear").onclick = function () { if (confirm("Delete all history?")) { set("gem_hist", "[]"); renderHist(); } };
  $("chk-export").onclick = function () {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([get("gem_hist", "[]")], { type: "application/json" }));
    a.download = "sentence-history.json"; a.click();
  };
  renderHist();

  // ---------- Gemini ----------
  function callOnce(parts, model) {
    var key = get("gem_key", "");
    if (!key) { $("chk-set").open = true; return Promise.reject(new Error("Add your API key in Settings first.")); }
    return fetch(API + encodeURIComponent(model) + ":generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.2 } })
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) {
          var m = (j.error && j.error.message) || "Request failed";
          if (r.status === 429) m = "Free limit reached. Wait a minute (or until tomorrow) and try again.";
          else if (r.status === 400 || r.status === 403) m = "API key or model problem: " + m;
          var err = new Error(m); err.status = r.status; throw err;
        }
        var t = ((j.candidates || [{}])[0].content || { parts: [] }).parts.map(function (p) { return p.text || ""; }).join("");
        return JSON.parse(t.replace(/```json|```/g, "").trim());
      });
    });
  }

  var FALLBACK_MODEL = "gemini-3.5-flash-lite";   // lighter model, used when the main one is busy
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function callGemini(parts) {
    var main = get("gem_model", DEFAULT_MODEL);
    var busy = function (e) { return e.status === 503 || e.status === 500 || e.status === 504; };
    return callOnce(parts, main).catch(function (e) {
      if (!busy(e)) throw e;
      status("Model is busy, retrying…");
      return wait(1500).then(function () { return callOnce(parts, main); });
    }).catch(function (e) {
      if (!busy(e) || main === FALLBACK_MODEL) throw e;
      status("Trying a lighter model…");
      return callOnce(parts, FALLBACK_MODEL);
    });
  }

  function show(r) {
    var ok = r.is_correct === true || r.is_correct === "true";
    $("chk-out").innerHTML =
      '<div class="chk-card ' + (ok ? "good" : "bad") + '">' +
      '<p><span class="chk-l">You said</span> ' + esc(r.heard) + "</p>" +
      "<p><b>" + (ok ? "✅ Correct" : "❌ Needs a fix") + "</b></p>" +
      (ok ? "" : '<p><span class="chk-l">Correct</span> ' + esc(r.corrected) + "</p>") +
      '<p><span class="chk-l">Natural</span> ' + esc(r.natural) + "</p>" +
      (r.reason ? "<p>💡 " + esc(r.reason) + "</p>" : "") +
      (r.pattern && r.pattern !== "none" ? '<p class="chk-small">Pattern: ' + esc(r.pattern) + "</p>" : "") +
      (r.fluency_note ? '<p class="chk-small">🎙️ ' + esc(r.fluency_note) + "</p>" : "") +
      (r.say_it ? '<p class="chk-pron">🔊 ' + esc(r.say_it).replace(/\[/g, "<b>").replace(/\]/g, "</b>") + "</p>" : "") +
      (r.pronunciation_feedback ? '<p class="chk-pron">🗣️ ' + esc(r.pronunciation_feedback) + "</p>" : "") + "</div>";
    $("chk-text").value = r.heard || $("chk-text").value;
    var h = hist(); h.push({ t: Date.now(), said: r.heard, ok: ok, fix: r.corrected, natural: r.natural, pattern: r.pattern });
    set("gem_hist", JSON.stringify(h.slice(-300))); renderHist();
  }
  function run(parts) {
    $("chk-go").disabled = $("chk-mic").disabled = true; status("Checking…"); $("chk-out").innerHTML = "";
    callGemini(parts).then(show).then(function () { status(""); })
      .catch(function (e) { status("⚠️ " + e.message); })
      .then(function () { $("chk-go").disabled = $("chk-mic").disabled = false; });
  }
  $("chk-go").onclick = function () {
    var t = $("chk-text").value.trim();
    if (!t) return status("Type or speak a sentence first.");
    run([{ text: PROMPT + "\n\nTyped sentence: " + t }]);
  };

  // ---------- voice: record -> WAV 16 kHz mono -> Gemini ----------
  function toWav(blob) {
    return blob.arrayBuffer().then(function (buf) {
      var AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
      return new Promise(function (res, rej) { ac.decodeAudioData(buf, res, rej); }).then(function (a) {
        ac.close && ac.close();
        var off = new OfflineAudioContext(1, Math.ceil(a.duration * 16000), 16000), s = off.createBufferSource();
        s.buffer = a; s.connect(off.destination); s.start();
        return off.startRendering();
      });
    }).then(function (b) {
      var d = b.getChannelData(0), n = d.length, v = new DataView(new ArrayBuffer(44 + n * 2)), w = function (o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
      for (var i = 0; i < n; i++) { var x = Math.max(-1, Math.min(1, d[i])); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
      var bytes = new Uint8Array(v.buffer), bin = "", C = 0x8000;
      for (var j = 0; j < bytes.length; j += C) bin += String.fromCharCode.apply(null, bytes.subarray(j, j + C));
      return btoa(bin);
    });
  }
  var rec = null, chunks = [], timer = null;
  function stop() { if (rec && rec.state !== "inactive") rec.stop(); clearTimeout(timer); }
  $("chk-mic").onclick = function () {
    if (rec && rec.state === "recording") return stop();
    if (!navigator.mediaDevices || !window.MediaRecorder) return status("Voice recording is not supported in this browser. Type instead.");
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        $("chk-mic").textContent = "🎤 Speak"; $("chk-mic").classList.remove("rec");
        status("Preparing audio…");
        toWav(new Blob(chunks, { type: rec.mimeType })).then(function (b64) {
          run([{ text: PROMPT + "\n\nThe sentence is in the attached audio." }, { inlineData: { mimeType: "audio/wav", data: b64 } }]);
        }).catch(function () { status("⚠️ Could not read the recording. Try again or type."); });
      };
      rec.start(); $("chk-mic").textContent = "⏹ Stop"; $("chk-mic").classList.add("rec"); status("Listening… tap Stop when done.");
      timer = setTimeout(stop, MAX_SECONDS * 1000);
    }).catch(function () { status("⚠️ Microphone permission was blocked. Allow it in the browser settings."); });
  };
})();
