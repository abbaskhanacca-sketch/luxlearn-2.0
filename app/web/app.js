"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

async function api(path, opts = {}) {
  const r = await fetch(path, opts);
  if (!r.ok) {
    let msg = r.status + "";
    try { msg = (await r.json()).detail || msg; } catch {}
    throw new Error(msg);
  }
  return r.headers.get("content-type")?.includes("application/json") ? r.json() : r;
}
let toastT;
function toast(msg, ms = 2200) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), ms);
}

/* ---------- audio (TTS) ---------- */
const audioCache = new Map();
let curAudio;
async function speak(text) {
  if (!text) return;
  try {
    let url = audioCache.get(text);
    if (!url) {
      const r = await fetch("/api/tts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!r.ok) throw new Error("tts");
      url = URL.createObjectURL(await r.blob());
      audioCache.set(text, url);
    }
    if (curAudio) { curAudio.pause(); }
    curAudio = new Audio(url); curAudio.play().catch(() => {});
  } catch { toast("Voice not ready yet — try again in a moment"); }
}

/* ---------- tab switching ---------- */
$$(".tab").forEach((b) => b.addEventListener("click", () => {
  $$(".tab").forEach((x) => x.classList.remove("active"));
  $$(".view").forEach((x) => x.classList.remove("active"));
  b.classList.add("active");
  $("#view-" + b.dataset.view).classList.add("active");
  if (b.dataset.view === "learn") loadSRS();
  if (b.dataset.view === "progress") loadProgress();
}));

/* ============ CONVERSE ============ */
let convSession = null;
const chat = $("#chat");

function bubble(cls, html) {
  const d = document.createElement("div"); d.className = "msg " + cls; d.innerHTML = html;
  chat.appendChild(d); chat.scrollTop = chat.scrollHeight; return d;
}
function tutorBubble(lb, en, autoplay = true) {
  const d = bubble("tutor", `<div class="lb"></div>
    <div class="row"><button class="iconbtn play">🔊 Play</button>
    <button class="iconbtn tr">EN</button></div><div class="en"></div>`);
  $(".lb", d).textContent = lb;
  $(".en", d).textContent = en || "";
  $(".play", d).onclick = () => speak(lb);
  $(".tr", d).onclick = () => d.classList.toggle("show-en");
  if (autoplay) speak(lb);
}

$("#conv-start").onclick = async () => {
  const btn = $("#conv-start"); btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Starting';
  try {
    const res = await api("/api/converse/start", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme_id: $("#conv-theme").value || null }),
    });
    convSession = res.session_id;
    chat.innerHTML = "";
    $("#conv-hint").hidden = true;
    $("#conv-input").hidden = false;
    $("#conv-end").hidden = false;
    bubble("tutor", `<i>Theme: ${res.theme.title_en}${res.theme.title_lb ? " · " + res.theme.title_lb : ""}</i>`).style.opacity = .7;
    tutorBubble(res.reply_lb, res.reply_en);
  } catch (e) { toast("Start failed: " + e.message); }
  btn.disabled = false; btn.textContent = "Restart";
};

async function sendUserText(text, fromVoice) {
  if (!text || !text.trim()) { if (fromVoice) toast("Didn't catch that — try again"); return; }
  bubble("user", "").textContent = text;
  if (fromVoice) { const n = document.createElement("div"); n.className = "asr-note"; n.textContent = "↑ what I heard"; chat.appendChild(n); }
  const thinking = bubble("tutor", '<span class="spinner"></span>');
  try {
    const res = await api("/api/converse/turn", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: convSession, text }),
    });
    thinking.remove();
    tutorBubble(res.reply_lb, res.reply_en);
    if (res.correction) {
      const c = document.createElement("div"); c.className = "correction";
      c.innerHTML = "✍️ " + res.correction; chat.appendChild(c); chat.scrollTop = chat.scrollHeight;
    }
    if (res.vocab_added?.length) toast("Added to deck: " + res.vocab_added.join(", "));
  } catch (e) { thinking.remove(); toast("Reply failed: " + e.message); }
}

$("#send").onclick = () => { const v = $("#typed").value; $("#typed").value = ""; sendUserText(v, false); };
$("#typed").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#send").click(); });

$("#conv-end").onclick = async () => {
  if (!convSession) return;
  try {
    const res = await api("/api/converse/end", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: convSession, text: "" }),
    });
    const d = bubble("tutor", "<b>Session debrief</b><br>");
    d.innerHTML += (res.summary || "").replace(/\n/g, "<br>");
  } catch (e) { toast("Debrief failed: " + e.message); }
};

/* mic */
let media, chunks = [], recording = false, micStream;
$("#mic").onclick = async () => {
  if (!recording) {
    try { micStream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { toast("Microphone blocked. On a phone the app must be opened over HTTPS."); return; }
    media = new MediaRecorder(micStream); chunks = [];
    media.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    media.onstop = onRecStop;
    media.start(); recording = true; $("#mic").classList.add("recording");
  } else {
    media.stop(); recording = false; $("#mic").classList.remove("recording");
    micStream.getTracks().forEach((t) => t.stop());
  }
};
async function onRecStop() {
  const blob = new Blob(chunks, { type: media.mimeType || "audio/webm" });
  const note = bubble("user", '<span class="spinner"></span> transcribing…');
  try {
    const fd = new FormData(); fd.append("audio", blob, "rec.webm");
    const { text } = await api("/api/asr", { method: "POST", body: fd });
    note.remove();
    await sendUserText(text, true);
  } catch (e) { note.remove(); toast("ASR failed: " + e.message); }
}

/* ============ LISTEN ============ */
$("#lis-new").onclick = async () => {
  const area = $("#listen-area");
  area.innerHTML = '<div class="card"><span class="spinner"></span> Generating drill…</div>';
  try {
    const ex = await api("/api/listening/new", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ theme_id: $("#lis-theme").value || null, genre: $("#lis-genre").value || null }),
    });
    renderListening(ex);
  } catch (e) { area.innerHTML = `<div class="card hint">Failed: ${e.message}</div>`; }
};

function renderListening(ex) {
  const area = $("#listen-area"); area.innerHTML = "";
  const card = document.createElement("div"); card.className = "card";
  card.innerHTML = `<h3>${ex.title || "Listening"} <span class="pill">${ex.level} · ${ex.genre}</span></h3>
    <div class="bar"><button class="primary play">▶ Play audio</button>
    <button class="ghost reveal">Show transcript</button></div>
    <div class="transcript hint" style="display:none;margin-top:8px"></div>`;
  $(".transcript", card).textContent = ex.transcript_lb;
  $(".play", card).onclick = () => speak(ex.transcript_lb);
  $(".reveal", card).onclick = () => { const t = $(".transcript", card); t.style.display = t.style.display === "none" ? "block" : "none"; };
  area.appendChild(card);

  let answered = 0; const total = ex.questions.length; let correct = 0;
  ex.questions.forEach((q) => {
    const qd = document.createElement("div"); qd.className = "q";
    qd.innerHTML = `<div>${q.question_en}</div>`;
    q.options_en.forEach((opt, i) => {
      const b = document.createElement("button"); b.className = "opt"; b.textContent = opt;
      b.onclick = () => {
        if (qd.classList.contains("answered")) return;
        qd.classList.add("answered");
        const right = i === q.answer_index;
        if (right) correct++;
        b.classList.add(right ? "correct" : "wrong");
        if (!right) $$(".opt", qd)[q.answer_index].classList.add("correct");
        answered++;
        if (answered === total) finishListening(ex.level, correct, total);
      };
      qd.appendChild(b);
    });
    const ex2 = document.createElement("div"); ex2.className = "explain"; ex2.textContent = q.explanation_en;
    qd.appendChild(ex2);
    area.appendChild(qd);
  });
  speak(ex.transcript_lb); // auto-play once
}

async function finishListening(level, correct, total) {
  const area = $("#listen-area");
  const r = document.createElement("div"); r.className = "card";
  r.innerHTML = `<b>Score: ${correct}/${total}</b> <span class="spinner"></span>`;
  area.appendChild(r);
  try {
    const res = await api("/api/listening/result", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correct, total, level }),
    });
    r.innerHTML = `<b>Score: ${correct}/${total}</b> (${Math.round(res.accuracy * 100)}%). Listening level: <b>${res.listening_level}</b>.`;
    loadBadges();
  } catch { r.innerHTML = `<b>Score: ${correct}/${total}</b>`; }
}

/* ============ LEARN (SRS) ============ */
let dueCards = [], srsIdx = 0;
async function loadSRS() {
  $("#srs-area").innerHTML = '<div class="card"><span class="spinner"></span></div>';
  try {
    dueCards = await api("/api/vocab/due"); srsIdx = 0;
    const st = await api("/api/vocab/stats");
    $("#srs-count").textContent = `${st.due} due · ${st.total} total · ${st.mastered} mastered`;
    showCard();
  } catch (e) { $("#srs-area").innerHTML = `<div class="card hint">${e.message}</div>`; }
}
$("#srs-refresh").onclick = loadSRS;

function showCard() {
  const area = $("#srs-area");
  if (srsIdx >= dueCards.length) {
    area.innerHTML = `<div class="card flash"><div class="word">🎉</div><div>No cards due. Have a conversation to grow your deck!</div></div>`;
    return;
  }
  const c = dueCards[srsIdx];
  const card = document.createElement("div"); card.className = "card flash";
  card.innerHTML = `<div class="word"></div>
    <button class="iconbtn play">🔊</button>
    <div class="gloss"></div><div class="ex"></div>
    <div class="reveal"><button class="primary">Show answer</button></div>
    <div class="rate" hidden>
      <button class="r-again" data-r="again">Again</button>
      <button class="r-hard" data-r="hard">Hard</button>
      <button class="r-good" data-r="good">Good</button>
      <button class="r-easy" data-r="easy">Easy</button></div>`;
  $(".word", card).textContent = c.lb;
  $(".gloss", card).textContent = c.en;
  $(".ex", card).textContent = c.example || "";
  $(".play", card).onclick = () => speak(c.lb);
  $(".reveal button", card).onclick = () => { card.classList.add("revealed"); $(".reveal", card).hidden = true; $(".rate", card).hidden = false; };
  $$(".rate button", card).forEach((b) => b.onclick = async () => {
    try { await api("/api/vocab/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: c.id, rating: b.dataset.r }) }); }
    catch (e) { toast(e.message); }
    srsIdx++; showCard();
  });
  area.innerHTML = ""; area.appendChild(card);
}

/* ============ PROGRESS ============ */
async function loadProgress() {
  const area = $("#progress-area"); area.innerHTML = '<div class="card"><span class="spinner"></span></div>';
  try {
    const p = await api("/api/progress");
    const lvl = (x) => ({ A1: 1, A2: 2, B1: 3 }[x] || 1);
    const pct = (cur, tgt) => Math.min(100, Math.round((lvl(cur) / lvl(tgt)) * 100));
    area.innerHTML = `
    <div class="card">
      <h3>Where you are</h3>
      <div class="metric"><span>🗣️ Speaking <b>${p.speaking.level}</b> → target ${p.speaking.target}</span><span>${pct(p.speaking.level, p.speaking.target)}%</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct(p.speaking.level, p.speaking.target)}%"></div></div>
      <div class="metric" style="margin-top:10px"><span>👂 Listening <b>${p.listening.level}</b> → target ${p.listening.target}</span><span>${pct(p.listening.level, p.listening.target)}%</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${pct(p.listening.level, p.listening.target)}%"></div></div>
    </div>
    <div class="card">
      <h3>Activity</h3>
      <div class="metric"><span>💬 Conversations</span><span>${p.sessions.converse}</span></div>
      <div class="metric"><span>👂 Listening drills</span><span>${p.sessions.listening}</span></div>
      <div class="metric"><span>🃏 Vocab (due / total / mastered)</span><span>${p.vocab.due} / ${p.vocab.total} / ${p.vocab.mastered}</span></div>
    </div>
    <div class="card">
      <h3>Top things to work on</h3>
      ${p.top_errors.length ? p.top_errors.map((e) => `<div class="metric"><span><s>${e.wrong}</s> → <b>${e.correct}</b> <span class="hint">${e.note || e.category}</span></span><span>×${e.count}</span></div>`).join("") : '<div class="hint">No recurring mistakes logged yet.</div>'}
    </div>`;
    // sync settings controls
    $("#set-mode").value = p.correction_mode;
    $("#set-ratio").value = Math.round(p.lb_ratio * 100); $("#ratio-val").textContent = Math.round(p.lb_ratio * 100) + "%";
    $("#set-speak").value = p.speaking.level; $("#set-listen").value = p.listening.level;
  } catch (e) { area.innerHTML = `<div class="card hint">${e.message}</div>`; }
}
$("#set-ratio").addEventListener("input", (e) => $("#ratio-val").textContent = e.target.value + "%");
$("#set-save").onclick = async () => {
  try {
    await api("/api/settings", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correction_mode: $("#set-mode").value,
        lb_ratio: (+$("#set-ratio").value) / 100,
        speaking_level: $("#set-speak").value,
        listening_level: $("#set-listen").value,
      }),
    });
    $("#set-status").textContent = "Saved ✓"; loadBadges();
  } catch (e) { $("#set-status").textContent = "Failed: " + e.message; }
};

/* ============ INIT ============ */
async function loadBadges() {
  try {
    const p = await api("/api/progress");
    $("#badge-speak").textContent = `🗣️ ${p.speaking.level}→${p.speaking.target}`;
    $("#badge-listen").textContent = `👂 ${p.listening.level}→${p.listening.target}`;
  } catch {}
}
async function loadThemes() {
  try {
    const themes = await api("/api/themes");
    for (const sel of [$("#conv-theme"), $("#lis-theme")]) {
      themes.forEach((t) => { const o = document.createElement("option"); o.value = t.id; o.textContent = t.title_en; sel.appendChild(o); });
    }
  } catch {}
}
(async function init() {
  await loadThemes();
  loadBadges();
  try {
    const h = await api("/api/health");
    if (!h.brain_configured) toast("⚠️ No Gemini key set — see README to add GEMINI_API_KEY", 6000);
  } catch {}
  fetch("/api/warm", { method: "POST" }).catch(() => {}); // preload speech models
})();
