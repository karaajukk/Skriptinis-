/* =====================================================================
   custom.js - LD11 (kontaktų forma) + LD12 (kompetencijų pažangos modulis)
   ===================================================================== */

document.addEventListener("DOMContentLoaded", function () {
  initContactForm();
  initSkillModule();
});

/* =====================================================================
   LD11: KONTAKTŲ FORMA
   ===================================================================== */
function initContactForm() {
  const form = document.getElementById("contact-form");
  if (!form) return;

  const output = document.getElementById("form-output");
  const submitBtn = document.getElementById("submit-btn");
  const clearBtn = document.getElementById("clear-btn");
  const touched = new Set(); // laukai, kuriuos vartotojas jau lietė

  const ratingCheck = (v) => {
    if (v === "") return "Laukas privalomas";
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 10 ? "" : "Įveskite sveiką skaičių nuo 1 iki 10";
  };

  const rules = {
    firstName: (v) => (v === "" ? "Laukas privalomas" : /^\p{L}+$/u.test(v) ? "" : "Vardą gali sudaryti tik raidės"),
    lastName: (v) => (v === "" ? "Laukas privalomas" : /^\p{L}+$/u.test(v) ? "" : "Pavardę gali sudaryti tik raidės"),
    email: (v) => (v === "" ? "Laukas privalomas" : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Netinkamas el. pašto formatas"),
    phone: (v) => (v === "" ? "Laukas privalomas" : /^\+370 6\d{2} \d{5}$/.test(v) ? "" : "Numeris turi atitikti formatą +370 6xx xxxxx"),
    address: (v) => (v.trim() === "" ? "Laukas privalomas" : ""),
    q1: ratingCheck,
    q2: ratingCheck,
    q3: ratingCheck,
  };
  const fieldNames = Object.keys(rules);

  // Rodo arba nuima vieno lauko klaidą
  function showError(name, message) {
    const input = form.elements[name];
    const errorBox = form.querySelector('[data-error-for="' + name + '"]');
    input.classList.toggle("is-invalid", message !== "");
    if (errorBox) errorBox.textContent = message;
  }

  // Patikrina visus laukus; jei show = true, rodo klaidas tik paliestiems laukams
  function validateAll(show) {
    let valid = true;
    fieldNames.forEach((name) => {
      const message = rules[name](form.elements[name].value);
      if (message !== "") valid = false;
      if (show && touched.has(name)) showError(name, message);
    });
    return valid;
  }

  // Telefono formatavimas: tik skaitmenys, automatiškai +370 6xx xxxxx
  function formatPhone(raw) {
    let digits = raw.replace(/\D/g, "");
    if (digits.startsWith("370")) digits = digits.slice(3);
    else if (digits.startsWith("8")) digits = digits.slice(1);
    const local = digits.slice(0, 8);
    if (local === "") return "";
    let result = "+370 " + local.slice(0, 3);
    if (local.length > 3) result += " " + local.slice(3);
    return result;
  }

  function updateSubmitState() {
    submitBtn.disabled = !validateAll(true);
  }

  form.addEventListener("input", function (e) {
    const name = e.target.name;
    if (!rules[name]) return;
    if (name === "phone") e.target.value = formatPhone(e.target.value);
    touched.add(name);
    updateSubmitState();
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault(); // puslapis neperkraunamas
    if (!validateAll(false)) return;

    const data = {
      firstName: form.elements.firstName.value.trim(),
      lastName: form.elements.lastName.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value,
      address: form.elements.address.value.trim(),
      q1: Number(form.elements.q1.value),
      q2: Number(form.elements.q2.value),
      q3: Number(form.elements.q3.value),
    };
    console.log(data);

    const average = (data.q1 + data.q2 + data.q3) / 3;
    const lines = [
      "Vardas: " + data.firstName,
      "Pavardė: " + data.lastName,
      "El. paštas: " + data.email,
      "Tel. Numeris: " + data.phone,
      "Adresas: " + data.address,
      "1 klausimas: " + data.q1,
      "2 klausimas: " + data.q2,
      "3 klausimas: " + data.q3,
      data.firstName + " " + data.lastName + ": " + average.toFixed(2),
    ];
    output.replaceChildren();
    lines.forEach(function (text) {
      const row = document.createElement("div");
      row.textContent = text; // textContent - saugu nuo HTML įterpimo
      output.appendChild(row);
    });
  });

  clearBtn.addEventListener("click", function () {
    form.reset();
    touched.clear();
    output.replaceChildren();
    fieldNames.forEach((name) => showError(name, ""));
    updateSubmitState();
  });

  updateSubmitState(); // pradžioje mygtukas neaktyvus
}

/* =====================================================================
   LD12: KOMPETENCIJŲ PAŽANGOS MODULIS
   ===================================================================== */
const STATUSES = ["Planuojama", "Mokomasi", "Atlikta"];
const STORAGE_KEY = "cv-skill-states";

const LEVELS = [
  { level: 1, min: 0, rank: "Pradedantysis" },
  { level: 2, min: 50, rank: "Praktikantas" },
  { level: 3, min: 150, rank: "Specialistas" },
  { level: 4, min: 300, rank: "Profesionalas" },
];

// Pradinė būsena (bendra suma 320 XP)
const INITIAL_SKILLS = [
  { id: 1, name: "HTML ir CSS", status: "Atlikta", xp: 30 },
  { id: 2, name: "JavaScript pagrindai", status: "Atlikta", xp: 40 },
  { id: 3, name: "Python", status: "Mokomasi", xp: 50 },
  { id: 4, name: "Git ir GitHub", status: "Mokomasi", xp: 20 },
  { id: 5, name: "SQL duomenų bazės", status: "Planuojama", xp: 40 },
  { id: 6, name: "VHDL ir FPGA", status: "Planuojama", xp: 60 },
  { id: 7, name: "Mašininis mokymasis", status: "Planuojama", xp: 80 },
];

let skills = [];

function initSkillModule() {
  if (!document.getElementById("kanban")) return;
  skills = loadSkills();
  refreshModule();
}

// Įkelia įgūdžius: pradinė būsena + išsaugotos būsenos iš Local Storage
function loadSkills() {
  const list = INITIAL_SKILLS.map((s) => ({ ...s }));
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === "object") {
      list.forEach((s) => {
        if (STATUSES.includes(saved[s.id])) s.status = saved[s.id];
      });
    }
  } catch (err) {
    /* nėra duomenų arba jie sugadinti - lieka pradinė būsena */
  }
  return list;
}

function saveSkills() {
  try {
    const map = {};
    skills.forEach((s) => (map[s.id] = s.status));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    /* saugykla nepasiekiama */
  }
}

// Pakeičia įgūdžio būseną ir perskaičiuoja viską
function changeStatus(id, newStatus) {
  const skill = skills.find((s) => s.id === id);
  if (!skill) return;
  skill.status = newStatus;
  saveSkills();
  refreshModule();
}

// Sugeneruoja korteles JavaScript pagalba
function renderBoard() {
  document.querySelectorAll("#kanban .kanban-list").forEach((list) => list.replaceChildren());

  skills.forEach((skill) => {
    const card = document.createElement("div");
    card.className = "skill-card";

    const title = document.createElement("h4");
    title.textContent = skill.name;

    const xp = document.createElement("span");
    xp.className = "skill-xp";
    xp.textContent = skill.xp + " XP";

    const select = document.createElement("select");
    select.className = "skill-select";
    select.setAttribute("aria-label", "Pakeisti įgūdžio „" + skill.name + "“ būseną");
    STATUSES.forEach((status) => {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status;
      option.selected = status === skill.status;
      select.appendChild(option);
    });
    select.addEventListener("change", () => changeStatus(skill.id, select.value));

    card.append(title, xp, select);
    document.querySelector('#kanban [data-status="' + skill.status + '"] .kanban-list').appendChild(card);
  });

  STATUSES.forEach((status) => {
    const count = skills.filter((s) => s.status === status).length;
    document.querySelector('#kanban [data-status="' + status + '"] .kanban-count').textContent = count;
  });
}

function getTotalXp() {
  return skills.filter((s) => s.status === "Atlikta").reduce((sum, s) => sum + s.xp, 0);
}

function getLevelInfo(xp) {
  if (xp >= 300) {
    return LEVELS[3];
  } else if (xp >= 150) {
    return LEVELS[2];
  } else if (xp >= 50) {
    return LEVELS[1];
  } else {
    return LEVELS[0];
  }
}

// Progresas nuo einamojo lygio pradžios iki sekančio lygio ribos
function getProgressPercent(xp) {
  const info = getLevelInfo(xp);
  if (info.level === 4) return 100;
  const next = LEVELS[info.level];
  return Math.round(((xp - info.min) / (next.min - info.min)) * 100);
}

function updateAvatar(level) {
  const avatar = document.getElementById("user-avatar");
  if (level === 4) {
    avatar.src = "assets/img/level-4.svg";
  } else if (level === 3) {
    avatar.src = "assets/img/level-3.svg";
  } else if (level === 2) {
    avatar.src = "assets/img/level-2.svg";
  } else {
    avatar.src = "assets/img/level-1.svg";
  }
  avatar.alt = "Vartotojo ikonėlė, " + level + " lygis";
}

function updateProgress() {
  const xp = getTotalXp();
  const info = getLevelInfo(xp);
  const percent = getProgressPercent(xp);

  document.getElementById("user-xp").textContent = xp;
  document.getElementById("user-level").textContent = info.level;
  document.getElementById("user-rank").textContent = info.rank;

  const bar = document.getElementById("xp-bar");
  document.getElementById("xp-bar-fill").style.width = percent + "%";
  bar.setAttribute("aria-valuenow", percent);

  const caption = document.getElementById("xp-caption");
  if (info.level === 4) {
    caption.textContent = "Pasiektas aukščiausias lygis";
  } else {
    const next = LEVELS[info.level];
    caption.textContent = percent + "% iki " + next.level + " lygio (trūksta " + (next.min - xp) + " XP)";
  }
  updateAvatar(info.level);
}

function updateStats() {
  const total = skills.length;
  const done = skills.filter((s) => s.status === "Atlikta").length;
  document.getElementById("stat-total").textContent = total;
  document.getElementById("stat-done").textContent = done;
  document.getElementById("stat-percent").textContent = Math.round((done / total) * 100) + "%";
}

// Pasiekimai (papildoma užduotis)
const ACHIEVEMENTS = [
  { title: "Įgūdžių atradėjas", text: "Atlikite bent 1 įgūdį", check: (done) => done >= 1 },
  { title: "Įgūdžių meistras", text: "Atlikite bent 4 įgūdžius", check: (done) => done >= 4 },
  { title: "Įgūdžių ekspertas", text: "Pasiekite 4 lygį", check: (done, level) => level === 4 },
];

function renderAchievements() {
  const box = document.getElementById("achievements");
  const done = skills.filter((s) => s.status === "Atlikta").length;
  const level = getLevelInfo(getTotalXp()).level;
  box.replaceChildren();

  ACHIEVEMENTS.forEach((a) => {
    const unlocked = a.check(done, level);
    const card = document.createElement("div");
    card.className = "achievement " + (unlocked ? "unlocked" : "locked");

    const icon = document.createElement("i");
    icon.className = "bi " + (unlocked ? "bi-trophy-fill" : "bi-lock-fill");

    const title = document.createElement("h4");
    title.textContent = a.title;

    const text = document.createElement("p");
    text.textContent = a.text;

    const state = document.createElement("span");
    state.className = "achievement-state";
    state.textContent = unlocked ? "Atrakinta" : "Neatrakinta";

    card.append(icon, title, text, state);
    box.appendChild(card);
  });
}

function refreshModule() {
  renderBoard();
  updateProgress();
  updateStats();
  renderAchievements();
}
