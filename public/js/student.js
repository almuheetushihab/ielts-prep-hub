const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
let lang = "bn",
  tab = "home",
  items = [],
  n = 0,
  known = [],
  rec,
  clip = "";
try {
  known = JSON.parse(localStorage.getItem("known")) || [];
} catch (e) {}
let track = { days: {}, target: 10 },
  find = "";
try {
  track = { ...track, ...JSON.parse(localStorage.getItem("track")) };
} catch (e) {}
const day = (d = new Date()) => d.toLocaleDateString("en-CA"),
  today = () => track.days[day()] || 0;
const save = () => {
  try {
    localStorage.setItem("known", JSON.stringify(known));
    localStorage.setItem("track", JSON.stringify(track));
  } catch (e) {}
};
function streak() {
  let n = 0,
    d = new Date();
  if (!(today() >= track.target)) d.setDate(d.getDate() - 1);
  while ((track.days[day(d)] || 0) >= track.target) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
const words = () => [
  ...items
    .filter((x) => x.kind === "word")
    .map((x) => ({
      id: x.id,
      word: x.title,
      meaningBn: x.text,
      examples: [{ en: x.ex }],
    })),
  ...DATA.words,
];
function wordList() {
  const f = find.toLowerCase(),
    all = words()
      .filter((w) => (w.word + " " + w.meaningBn).toLowerCase().includes(f))
      .sort((a, b) => known.includes(a.id) - known.includes(b.id));
  return (
    all
      .slice(0, 30)
      .map((w) =>
        card(
          `<h2>${esc(w.word)}</h2><p>${esc(w.ipa)}</p><p>${esc(w.meaningBn)}</p><p><i>${esc(w.examples?.[0]?.en)}</i></p><button data-say="${esc(w.word)}">🔊 ${T("Listen", "শুনুন")}</button> ${known.includes(w.id) ? "✓ " + T("Read", "পড়া হয়েছে") : `<button class="main" data-known="${esc(w.id)}">${T("I read it", "পড়েছি")}</button>`}`,
        ),
      )
      .join("") || card(T("No word found.", "কোনো word পাওয়া যায়নি।"))
  );
}
const stats = () => {
  const total = words().length,
    done = words().filter((w) => known.includes(w.id)).length;
  return card(
    `<p><b>${T("Today", "আজ")}: ${today()} / ${track.target}</b></p><progress value="${today()}" max="${track.target}"></progress><p>${T("Total read", "মোট পড়া")}: ${done} / ${total}, ${T("left", "বাকি")}: ${total - done}<br>Streak: ${streak()} ${T("days", "দিন")}</p><label>${T("Daily target", "দৈনিক target")}<input id="target" type="number" min="1" max="100" value="${track.target}"></label>`,
  );
};
const T = (en, bn) => (lang === "bn" ? bn : en);
const TABS = {
  home: ["Home", "হোম"],
  words: ["Vocabulary", "শব্দ"],
  speaking: ["Speaking", "Speaking"],
  listening: ["Listening", "Listening"],
  reading: ["Reading", "Reading"],
  grammar: ["Grammar", "Grammar"],
  writing: ["Writing", "Writing"],
  videos: ["Videos", "ভিডিও"],
  library: ["Library", "Library"],
};
const card = (h) => `<section class="card">${h}</section>`;
function media(x) {
  const u = esc(x.url),
    e = x.url?.split(".").pop();
  let v = x.text ? `<p style="white-space:pre-wrap">${esc(x.text)}</p>` : "";
  if (x.kind === "file" && ["mp3", "m4a", "wav", "ogg"].includes(e))
    v += `<audio controls src="${u}"></audio>`;
  else if (x.kind === "file" && ["mp4", "webm"].includes(e))
    v += `<video controls src="${u}"></video>`;
  if (x.url)
    v += `<p><a href="${u}" target="_blank" rel="noopener">${T("Open", "খুলুন")}</a></p>`;
  return card(`<h3>${esc(x.title)}</h3>${v}`);
}
const extra = (c) =>
  items
    .filter((x) => x.category === c)
    .map(media)
    .join("");
function quiz(qs) {
  return (
    qs
      .map(
        (q) =>
          `<div class="q" data-a="${esc(JSON.stringify([q.answer, ...(q.acceptedVariants || [])].flat()))}"><p><b>${q.number}.</b> ${esc(q.text)}</p>${
            q.options
              ? `<select><option value="">—</option>${q.options
                  .map((o) => {
                    const v =
                      typeof o === "string" ? o : o.key || o.label || o.id;
                    return `<option value="${esc(v)}">${esc(typeof o === "string" ? o : v + ": " + (o.text || ""))}</option>`;
                  })
                  .join("")}</select>`
              : "<input>"
          }<small></small></div>`,
      )
      .join("") +
    `<button class="main" data-act="check">${T("Check answers", "উত্তর মিলান")}</button> <b id="score"></b>`
  );
}
const pick = (list, label) =>
  `<select id="pick">${list.map((x, i) => `<option value="${i}" ${i === n ? "selected" : ""}>${esc(label(x))}</option>`).join("")}</select>`;
const VIEW = {
  home: () =>
    card(
      `<h2>${T("Today’s plan", "আজকের পড়া")}</h2><ol><li>${T("Learn 5 new words", "৫টি নতুন শব্দ শিখুন")}</li><li>${T("One speaking question", "একটি speaking প্রশ্ন")}</li><li>${T("One listening or reading set", "একটি listening বা reading set")}</li></ol><p>${T("Words learned", "শেখা শব্দ")}: ${known.length} / ${words().length}</p><progress value="${known.length}" max="${words().length}"></progress>`,
    ) + extra("home"),
  words: () =>
    stats() +
    `<input id="find" aria-label="Search" placeholder="${T("Search word", "Word খুঁজুন")}" value="${esc(find)}"><div id="wl">${wordList()}</div>` +
    items
      .filter((x) => x.category === "words" && x.kind !== "word")
      .map(media)
      .join(""),
  speaking: () => {
    const all = [...DATA.s1, ...DATA.s2, ...DATA.s3],
      q = all[n % all.length];
    return (
      card(
        `<p>Part ${q.part}: ${esc(q.topic)}</p><h2>${esc(q.question)}</h2><ul>${(q.cuePoints || []).map((c) => `<li>${esc(c)}</li>`).join("")}</ul><button data-act="random">${T("Another question", "অন্য প্রশ্ন")}</button> <button class="main" data-act="record">${rec ? T("Stop", "থামান") : T("Record", "Record করুন")}</button>${clip ? `<audio controls src="${clip}"></audio>` : ""}`,
      ) + extra("speaking")
    );
  },
  listening: () => {
    const s = DATA.scripts[n % DATA.scripts.length];
    return (
      pick(DATA.scripts, (x) => x.title) +
      card(
        `<p>${esc(s.instruction)}</p><button data-act="play">${T("Play (computer voice)", "শুনুন (computer voice)")}</button> <button data-act="stop">${T("Stop", "থামান")}</button>${quiz(DATA.lq.filter((q) => q.scriptId === s.id))}`,
      ) +
      extra("listening")
    );
  },
  reading: () => {
    const ps = [...DATA.passages, ...DATA.gpassages],
      p = ps[n % ps.length];
    return (
      pick(ps, (x) => x.title) +
      card(
        p.paragraphs
          .map((x) => `<p><b>${esc(x.label)}</b> ${esc(x.text)}</p>`)
          .join(""),
      ) +
      card(quiz(DATA.rq.filter((q) => q.passageId === p.id))) +
      extra("reading")
    );
  },
  grammar: () =>
    DATA.grammar
      .map((g) =>
        card(
          `<h3>${esc(g.title)}</h3><p>${esc(lang === "bn" ? g.explanationBn : g.explanationEn)}</p><ul>${g.rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>`,
        ),
      )
      .join("") + extra("grammar"),
  writing: () =>
    card(
      `<h2>${T("Writing practice", "Writing অনুশীলন")}</h2><textarea id="write" rows="14" aria-label="Writing"></textarea><p id="count">0 words</p>`,
    ) + extra("writing"),
  videos: () =>
    extra("videos") +
    DATA.videos.map((v) => media({ title: v.title, url: v.url })).join(""),
  library: () =>
    extra("library") ||
    card(
      T(
        "No files yet. The admin can upload them.",
        "এখনো কোনো file নেই। Admin upload করলে এখানে আসবে।",
      ),
    ),
};
function render() {
  $("#nav").innerHTML = Object.entries(TABS)
    .map(
      ([k, v]) =>
        `<button data-tab="${k}" class="${k === tab ? "on" : ""}">${T(...v)}</button>`,
    )
    .join("");
  $("#main").innerHTML = VIEW[tab]();
}
const say = (t) => {
  const u = new SpeechSynthesisUtterance(t);
  u.lang = "en-GB";
  u.rate = 0.9;
  speechSynthesis.speak(u);
};
async function record() {
  if (rec) {
    rec.stop();
    return;
  }
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true }),
      parts = [];
    rec = new MediaRecorder(s);
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.onstop = () => {
      s.getTracks().forEach((t) => t.stop());
      clip = URL.createObjectURL(new Blob(parts, { type: rec.mimeType }));
      rec = null;
      if (tab === "speaking") render();
    };
    rec.start();
    render();
  } catch (e) {
    alert(T("Microphone is not available.", "Microphone পাওয়া যায়নি।"));
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (b.id === "lang") {
    lang = lang === "bn" ? "en" : "bn";
    render();
  } else if (d.tab) {
    speechSynthesis.cancel();
    rec?.stop();
    tab = d.tab;
    n = 0;
    render();
  } else if (d.say) say(d.say);
  else if (d.known) {
    known.push(d.known);
    track.days[day()] = today() + 1;
    save();
    render();
  } else if (d.act === "random") {
    rec?.stop();
    n = Math.floor(Math.random() * 999);
    clip = "";
    render();
  } else if (d.act === "record") record();
  else if (d.act === "play") {
    speechSynthesis.cancel();
    DATA.scripts[n].transcript.forEach((x) => say(x.text));
  } else if (d.act === "stop") speechSynthesis.cancel();
  else if (d.act === "check") {
    let ok = 0;
    const qs = document.querySelectorAll(".q");
    qs.forEach((q) => {
      const a = JSON.parse(q.dataset.a),
        v = q.querySelector("input,select").value.trim().toLowerCase(),
        good = a.some((x) => String(x).toLowerCase() === v);
      ok += good;
      q.querySelector("small").textContent = good ? "✓" : "✗ " + a[0];
    });
    $("#score").textContent = ok + " / " + qs.length;
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "pick") {
    speechSynthesis.cancel();
    n = +e.target.value;
    render();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "find") {
    find = e.target.value;
    $("#wl").innerHTML = wordList();
  }
  if (e.target.id === "target") {
    track.target = Math.max(1, +e.target.value || 10);
    save();
  }
  if (e.target.id === "write")
    $("#count").textContent =
      (e.target.value.match(/\S+/g) || []).length + " words";
});
fetch("/api/items")
  .then((r) => r.json())
  .then((x) => {
    items = x;
  })
  .catch(() => alert("Server চালু নেই। Terminal-এ node server.js দিন।"))
  .finally(render);
