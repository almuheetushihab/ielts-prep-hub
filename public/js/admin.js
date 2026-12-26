const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const CATS = [
  "library",
  "home",
  "words",
  "speaking",
  "listening",
  "reading",
  "grammar",
  "writing",
  "videos",
];
const TABS = {
  dash: "Dashboard",
  words: "Words",
  upload: "Upload",
  post: "Lesson / Link",
  all: "All content",
};
let pw = "",
  tab = "dash",
  items = [],
  editing = "",
  q = "";
const select = `<label>Section<select id="cat">${CATS.map((c) => `<option>${c}</option>`).join("")}</select></label>`;
async function api(method, url, body) {
  const r = await fetch(url, {
    method,
    headers: { "x-admin-password": pw },
    body,
  });
  if (!r.ok) throw new Error((await r.json()).error);
  return r.json();
}
const row = (i) =>
  `<div class="card"><b>${esc(i.title)}</b> <small>${esc(i.category)}</small><p>${esc(i.text)}</p>${i.kind === "word" ? `<button data-edit="${esc(i.id)}">Edit</button> ` : ""}<button data-del="${esc(i.id)}">মুছুন</button></div>`;
const rows = (list) =>
  list
    .filter((i) => (i.title + i.text).toLowerCase().includes(q.toLowerCase()))
    .map(row)
    .join("") || "<p>কিছু নেই।</p>";
const VIEW = {
  dash: () =>
    `<h2>Dashboard</h2>${[
      ["যোগ করা word", items.filter((i) => i.kind === "word").length],
      ["Upload করা file", items.filter((i) => i.kind === "file").length],
      ["Lesson / link", items.filter((i) => i.kind === "note").length],
    ]
      .map(([a, b]) => `<div class="card">${a}<h2>${b}</h2></div>`)
      .join("")}<h3>সর্বশেষ যোগ করা</h3>${items.slice(0, 5).map(row).join("")}`,
  words: () => {
    const w = items.find((i) => i.id === editing) || {};
    return `<form class="card" id="one"><h2>${editing ? "Word edit" : "নতুন word"}</h2><label>English word<input id="w" required value="${esc(w.title)}"></label><label>বাংলা অর্থ<input id="m" required value="${esc(w.text)}"></label><label>Example<input id="x" value="${esc(w.ex)}"></label><button class="main">Save</button></form><form class="card" id="bulk"><h2>একসাথে অনেক word</h2><p>প্রতি line-এ: word | বাংলা অর্থ | example</p><textarea id="lines" rows="8" required></textarea><button class="main">সব যোগ করুন</button></form><input id="q" placeholder="Search" value="${esc(q)}"><div id="rows">${rows(items.filter((i) => i.kind === "word"))}</div>`;
  },
  upload: () =>
    `<form class="card" id="up"><h2>PDF, audio, video upload</h2>${select}<label>Title<input id="t"></label><input id="file" type="file" required accept=".pdf,.mp3,.m4a,.wav,.ogg,.mp4,.webm,.txt,.jpg,.png"><progress id="bar" value="0" max="1"></progress><button class="main">Upload</button></form>`,
  post: () =>
    `<form class="card" id="note"><h2>Lesson বা link</h2>${select}<label>Title<input id="t" required></label><label>লেখা<textarea id="body" rows="7"></textarea></label><label>Link (https)<input id="url" type="url"></label><button class="main">Save</button></form>`,
  all: () =>
    `<input id="q" placeholder="Search" value="${esc(q)}"><div id="rows">${rows(items)}</div>`,
};
function render() {
  $("#nav").innerHTML =
    Object.entries(TABS)
      .map(
        ([k, v]) =>
          `<button data-tab="${k}" class="${k === tab ? "on" : ""}">${v}</button>`,
      )
      .join("") + "<button data-out>Logout</button>";
  $("#main").innerHTML = VIEW[tab]();
}
async function load() {
  items = await (await fetch("/api/items")).json();
  render();
}
function login() {
  $("#nav").innerHTML = "";
  $("#main").innerHTML =
    '<form class="card" id="login"><h2>Admin login</h2><label>Password<input id="pw" type="password" required></label><button class="main">Login</button></form>';
}
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = e.target.id;
  try {
    if (id === "login") {
      pw = $("#pw").value;
      await api("GET", "/api/check");
      return load();
    }
    if (id === "one") {
      await api(
        editing ? "PUT" : "POST",
        "/api/items" + (editing ? "?id=" + editing : ""),
        JSON.stringify({
          kind: "word",
          category: "words",
          title: $("#w").value.trim(),
          text: $("#m").value.trim(),
          ex: $("#x").value.trim(),
        }),
      );
      editing = "";
    }
    if (id === "bulk") {
      const have = new Set(
        items
          .filter((i) => i.kind === "word")
          .map((i) => i.title.toLowerCase()),
      );
      let added = 0,
        skip = 0;
      for (const l of $("#lines")
        .value.split("\n")
        .filter((l) => l.trim())) {
        const [title, text, ex] = l.split("|").map((s) => s.trim());
        if (!title || !text || have.has(title.toLowerCase())) {
          skip++;
          continue;
        }
        await api(
          "POST",
          "/api/items",
          JSON.stringify({ kind: "word", category: "words", title, text, ex }),
        );
        have.add(title.toLowerCase());
        added++;
      }
      alert(
        added + "টি যোগ হয়েছে, " + skip + "টি বাদ (ভুল format বা duplicate)",
      );
    }
    if (id === "note")
      await api(
        "POST",
        "/api/items",
        JSON.stringify({
          kind: "note",
          category: $("#cat").value,
          title: $("#t").value,
          text: $("#body").value,
          url: $("#url").value,
        }),
      );
    if (id === "up") {
      const f = $("#file").files[0];
      e.target.querySelector("button").disabled = true;
      $("#bar").removeAttribute("value");
      await api(
        "POST",
        "/api/upload?" +
          new URLSearchParams({
            name: f.name,
            title: $("#t").value,
            category: $("#cat").value,
          }),
        f,
      );
      alert("Upload হয়েছে");
    }
    await load();
  } catch (err) {
    alert("হয়নি: " + err.message);
    const b = e.target.querySelector("button");
    if (b) b.disabled = false;
  }
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset;
  if (d.tab) {
    tab = d.tab;
    q = editing = "";
    render();
  } else if ("out" in d) {
    pw = "";
    login();
  } else if (d.edit) {
    editing = d.edit;
    tab = "words";
    render();
    scrollTo(0, 0);
  } else if (d.del && confirm("মুছে ফেলবেন?")) {
    try {
      await api("DELETE", "/api/items?id=" + d.del);
      await load();
    } catch (err) {
      alert(err.message);
    }
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "q") {
    q = e.target.value;
    $("#rows").innerHTML = rows(
      tab === "words" ? items.filter((i) => i.kind === "word") : items,
    );
  }
});
login();
