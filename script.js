/* =========================================================
   DayFlow – Main logic (script.js)
   Handles: data storage, adding/editing/deleting tasks,
   filters, search, sorting, drag & drop, smart quick add,
   reminders, theme, keyboard shortcuts, import/export.
   ========================================================= */

/* ---------- 1. STORAGE & STATE ---------- */
const STORAGE = {
  tasks: "dayflow_tasks",
  history: "dayflow_history", // { "2026-12-17": { done: 3, focus: 50, sessions: 2 } }
  theme: "dayflow_theme",
};

function load(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

const state = {
  tasks: load(STORAGE.tasks, null), // null = first visit
  history: load(STORAGE.history, {}),
  view: "today",      // today | upcoming | all | completed | stats | focus
  category: null,     // Study | Personal | Work | Health | null
  search: "",
  priority: "all",
  sort: "custom",
  editingId: null,
  lastDeleted: null,
};

function saveTasks()   { localStorage.setItem(STORAGE.tasks, JSON.stringify(state.tasks)); }
function saveHistory() { localStorage.setItem(STORAGE.history, JSON.stringify(state.history)); }

/* ---------- 2. HELPERS ---------- */
const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const DEFAULT_TITLE = document.title;
const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };
const CATEGORY_ICON = { Study: "📚", Personal: "🏠", Work: "💼", Health: "💪" };
const VIEW_TITLES = { today: "📅 Today", upcoming: "📆 Upcoming", all: "🗂️ All Tasks", completed: "✅ Completed" };

const QUOTES = [
  ["The secret of getting ahead is getting started.", "Mark Twain"],
  ["It always seems impossible until it's done.", "Nelson Mandela"],
  ["Don't watch the clock; do what it does. Keep going.", "Sam Levenson"],
  ["Small daily improvements lead to stunning results.", "Robin Sharma"],
  ["Focus on being productive instead of busy.", "Tim Ferriss"],
  ["You don't have to be great to start, but you have to start to be great.", "Zig Ziglar"],
  ["Action is the foundational key to all success.", "Pablo Picasso"],
  ["Well done is better than well said.", "Benjamin Franklin"],
  ["The way to get started is to quit talking and begin doing.", "Walt Disney"],
  ["Discipline is choosing between what you want now and what you want most.", "Abraham Lincoln"],
  ["Done is better than perfect.", "Sheryl Sandberg"],
  ["Success is the sum of small efforts, repeated day in and day out.", "Robert Collier"],
  ["Your future is created by what you do today, not tomorrow.", "Robert Kiyosaki"],
  ["Either you run the day or the day runs you.", "Jim Rohn"],
  ["A year from now you may wish you had started today.", "Karen Lamb"],
  ["Dream big. Start small. Act now.", "Robin Sharma"],
  ["Motivation gets you going, but habit keeps you growing.", "John C. Maxwell"],
  ["The future depends on what you do today.", "Mahatma Gandhi"],
  ["Quality is not an act, it is a habit.", "Aristotle"],
  ["Great things are done by a series of small things brought together.", "Vincent van Gogh"],
];

/** Date as "YYYY-MM-DD" in local time */
function todayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00");
  d.setDate(d.getDate() + n);
  return todayStr(d);
}
function nowHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function toMinutes(hm) {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + m;
}
function formatTime(t) {
  if (!t) return "";
  let [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}
function friendlyDate(dateStr) {
  const today = todayStr();
  if (dateStr === today) return "Today";
  if (dateStr === addDays(today, 1)) return "Tomorrow";
  if (dateStr === addDays(today, -1)) return "Yesterday";
  return new Date(dateStr + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
/** Prevents HTML injection when showing user text */
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); }
function findTask(id) { return state.tasks.find((t) => t.id === id); }
function dayHistory(date) {
  if (!state.history[date]) state.history[date] = { done: 0, focus: 0, sessions: 0 };
  return state.history[date];
}
function nextOrder() {
  return state.tasks.reduce((max, t) => Math.max(max, t.order), 0) + 1;
}

/* ---------- 3. CREATING TASKS ---------- */
function makeTask(data) {
  return {
    id: uid(),
    title: data.title,
    desc: data.desc || "",
    date: data.date || todayStr(),
    time: data.time || "",
    priority: data.priority || "Medium",
    category: data.category || "Personal",
    recur: data.recur || "none",
    done: !!data.done,
    completedAt: data.done ? todayStr() : null,
    pinned: !!data.pinned,
    focusMinutes: 0,
    notified: false,
    order: nextOrder(),
    createdAt: Date.now(),
    spawnedId: null, // id of the next copy of a recurring task
  };
}

/** Sample tasks shown on the very first visit, so the app isn't empty */
function seedDemoTasks() {
  state.tasks = [];
  const today = todayStr();
  const demo = [
    { title: "Finish DBMS assignment", desc: "Normalization questions 1–5", time: "10:00", priority: "High", category: "Study", pinned: true },
    { title: "Morning walk", desc: "20 minutes + stretching", time: "07:00", priority: "Medium", category: "Health", done: true },
    { title: "Drink 8 glasses of water", priority: "Low", category: "Health", recur: "daily" },
    { title: "Read chapter 4 – Operating Systems", time: "16:00", priority: "Medium", category: "Study" },
    { title: "Call home", time: "20:30", priority: "Low", category: "Personal" },
    { title: "Submit internship form", desc: "Upload resume and ID proof", priority: "High", category: "Work", date: addDays(today, 1) },
  ];
  demo.forEach((d) => state.tasks.push(makeTask(d)));
  dayHistory(today).done = 1;
  saveTasks();
  saveHistory();
}

/** Smart quick add: "Revise maths #study !high @6pm tomorrow ~daily" */
function parseQuickAdd(text) {
  const data = {};
  let title = " " + text + " ";
  const take = (regex, handler) => {
    title = title.replace(regex, (...match) => { handler(match); return " "; });
  };

  take(/\s!(high|medium|med|low|h|m|l)(?=\s)/i, (m) => {
    data.priority = { h: "High", m: "Medium", l: "Low" }[m[1][0].toLowerCase()];
  });
  take(/\s#(study|personal|work|health)(?=\s)/i, (m) => { data.category = capitalize(m[1]); });
  take(/\s@(\d{1,2})(?::(\d{2}))?\s?(am|pm)?(?=\s)/i, (m) => {
    let h = Number(m[1]);
    const min = m[2] || "00";
    const ampm = (m[3] || "").toLowerCase();
    if (ampm === "pm" && h < 12) h += 12;
    if (ampm === "am" && h === 12) h = 0;
    if (h < 24 && Number(min) < 60) data.time = `${String(h).padStart(2, "0")}:${min}`;
  });
  take(/\s(tomorrow|tmrw)(?=\s)/i, () => { data.date = addDays(todayStr(), 1); });
  take(/\s(today)(?=\s)/i, () => { data.date = todayStr(); });
  take(/\s~(daily|weekly)(?=\s)/i, (m) => { data.recur = m[1].toLowerCase(); });

  data.title = title.replace(/\s+/g, " ").trim();
  return data;
}

/* ---------- 4. TASK ACTIONS ---------- */
function toggleTask(id) {
  const t = findTask(id);
  if (!t) return;
  t.done = !t.done;

  if (t.done) {
    t.completedAt = todayStr();
    t.pinned = false;
    dayHistory(t.completedAt).done++;
    if (t.recur !== "none") createNextOccurrence(t);
    toast("Nice work! Task completed ✅");
  } else {
    if (t.completedAt && state.history[t.completedAt]) {
      state.history[t.completedAt].done = Math.max(0, state.history[t.completedAt].done - 1);
    }
    t.completedAt = null;
    // Undo: remove the next copy of a recurring task if it wasn't started
    const spawned = t.spawnedId && findTask(t.spawnedId);
    if (spawned && !spawned.done) state.tasks = state.tasks.filter((x) => x.id !== spawned.id);
    t.spawnedId = null;
  }

  saveTasks();
  saveHistory();
  render();
  if (t.done) checkAllDoneToday();
}

/** Recurring tasks: when finished, schedule the next one */
function createNextOccurrence(t) {
  const base = t.date < todayStr() ? todayStr() : t.date;
  const next = makeTask({ ...t, done: false, pinned: false, date: addDays(base, t.recur === "daily" ? 1 : 7) });
  state.tasks.push(next);
  t.spawnedId = next.id;
}

function checkAllDoneToday() {
  const todays = state.tasks.filter((t) => t.date === todayStr());
  if (todays.length > 0 && todays.every((t) => t.done)) {
    launchConfetti();
    toast("🎉 All of today's tasks are done. Amazing!");
  }
}

function togglePin(id) {
  const t = findTask(id);
  if (!t || t.done) return;
  const pinnedCount = state.tasks.filter((x) => x.pinned && !x.done).length;
  if (!t.pinned && pinnedCount >= 3) {
    toast("🎯 Top 3 is full – unpin a task first");
    return;
  }
  t.pinned = !t.pinned;
  saveTasks();
  render();
}

function deleteTask(id) {
  const index = state.tasks.findIndex((t) => t.id === id);
  if (index === -1) return;
  const [removed] = state.tasks.splice(index, 1);
  state.lastDeleted = { task: removed, index };
  saveTasks();
  render();
  toast(`Deleted “${removed.title}”`, {
    actionLabel: "Undo",
    onAction: () => {
      if (!state.lastDeleted) return;
      state.tasks.splice(state.lastDeleted.index, 0, state.lastDeleted.task);
      state.lastDeleted = null;
      saveTasks();
      render();
    },
  });
}

/* ---------- 5. RENDERING ---------- */
function matchesView(t, today) {
  if (state.category) return t.category === state.category;
  switch (state.view) {
    case "today":     return t.date === today || (t.date < today && !t.done); // includes overdue
    case "upcoming":  return t.date > today && !t.done;
    case "completed": return t.done;
    default:          return true;
  }
}

function sortTasks(list) {
  const byTime = (a, b) => (a.date + (a.time || "99:99")).localeCompare(b.date + (b.time || "99:99"));
  const sorters = {
    custom:   (a, b) => a.order - b.order,
    time:     byTime,
    priority: (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byTime(a, b),
    created:  (a, b) => b.createdAt - a.createdAt,
  };
  // Pending tasks always appear before completed ones
  return list.sort((a, b) => (a.done - b.done) || sorters[state.sort](a, b));
}

function isOverdue(t) {
  if (t.done) return false;
  const today = todayStr();
  return t.date < today || (t.date === today && t.time && t.time < nowHM());
}

function taskItemHTML(t) {
  const overdue = isOverdue(t);
  const when = `${overdue ? "⚠️ " : "🗓 "}${friendlyDate(t.date)}${t.time ? " · " + formatTime(t.time) : ""}`;
  return `
    <li class="task prio-${t.priority.toLowerCase()} ${t.done ? "done" : ""} ${overdue ? "overdue" : ""}"
        data-id="${t.id}" draggable="${state.sort === "custom"}">
      <button class="check" data-action="toggle" title="Mark as ${t.done ? "not done" : "done"}"
              aria-label="Toggle complete">${t.done ? "✓" : ""}</button>
      <div class="task-body">
        <p class="task-title">${escapeHtml(t.title)}</p>
        ${t.desc ? `<p class="task-desc">${escapeHtml(t.desc)}</p>` : ""}
        <div class="meta">
          <span class="badge prio">${t.priority}</span>
          <span class="badge">${CATEGORY_ICON[t.category] || ""} ${t.category}</span>
          <span class="badge when">${when}</span>
          ${t.recur !== "none" ? `<span class="badge">🔁 ${t.recur}</span>` : ""}
          ${t.focusMinutes ? `<span class="badge">🍅 ${t.focusMinutes} min</span>` : ""}
        </div>
      </div>
      <div class="actions">
        <button data-action="pin" class="${t.pinned ? "active" : ""}" title="${t.pinned ? "Unpin" : "Pin to Top 3"}">🎯</button>
        <button data-action="focus" title="Start focus timer">🍅</button>
        <button data-action="edit" title="Edit">✏️</button>
        <button data-action="delete" title="Delete">🗑️</button>
      </div>
    </li>`;
}

function renderTaskViews() {
  const today = todayStr();
  const query = state.search.trim().toLowerCase();
  const searching = query.length > 0;
  const showTop3 = !searching && !state.category && state.view === "today";

  let list = state.tasks.filter((t) =>
    searching ? (t.title + " " + t.desc).toLowerCase().includes(query) : matchesView(t, today));
  if (state.priority !== "all") list = list.filter((t) => t.priority === state.priority);
  if (showTop3) list = list.filter((t) => !(t.pinned && !t.done)); // pinned ones show in Top 3
  sortTasks(list);

  // Top 3 section
  $("#top3Section").hidden = !showTop3;
  if (showTop3) {
    const pinned = sortTasks(state.tasks.filter((t) => t.pinned && !t.done));
    $("#top3List").innerHTML = pinned.length
      ? pinned.map(taskItemHTML).join("")
      : `<li class="top3-empty">Click 🎯 on any task to pin your most important work here (max 3).</li>`;
  }

  $("#taskList").innerHTML = list.map(taskItemHTML).join("");

  // Title + empty state
  $("#viewTitle").textContent = searching
    ? `🔍 Results for “${state.search.trim()}”`
    : state.category ? `${CATEGORY_ICON[state.category]} ${state.category}` : VIEW_TITLES[state.view];

  $("#emptyState").hidden = list.length > 0;
  if (searching) {
    $("#emptyTitle").textContent = "No matching tasks";
    $("#emptySub").textContent = "Try a different word.";
  } else if (state.view === "completed") {
    $("#emptyTitle").textContent = "No completed tasks yet";
    $("#emptySub").textContent = "Finish a task and it will show up here.";
  } else {
    $("#emptyTitle").textContent = "You're all clear! 🎈";
    $("#emptySub").textContent = "Add a task above, or press N.";
  }
}

function renderHeader() {
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const emoji = hour < 12 ? "☀️" : hour < 17 ? "🌤️" : "🌙";
  $("#greeting").textContent = `${greet} ${emoji}`;
  $("#todayDate").textContent = new Date().toLocaleDateString(undefined,
    { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Quote changes once per day
  const start = new Date(new Date().getFullYear(), 0, 0);
  const dayOfYear = Math.floor((new Date() - start) / 86400000);
  const [quote, author] = QUOTES[dayOfYear % QUOTES.length];
  $("#quote").textContent = `“${quote}” — ${author}`;

  // Progress ring for today's tasks
  const todays = state.tasks.filter((t) => t.date === todayStr());
  const done = todays.filter((t) => t.done).length;
  const pct = todays.length ? Math.round((done / todays.length) * 100) : 0;
  const circumference = 2 * Math.PI * 52;
  $("#progressRing").style.strokeDashoffset = circumference * (1 - pct / 100);
  $("#progressPct").textContent = pct + "%";
  $("#progressLabel").textContent = `${done} of ${todays.length} done`;
}

function renderCounts() {
  const today = todayStr();
  const todayCount = state.tasks.filter((t) => !t.done && t.date <= today).length;
  const upcomingCount = state.tasks.filter((t) => !t.done && t.date > today).length;
  $("#countToday").textContent = todayCount || "";
  $("#countUpcoming").textContent = upcomingCount || "";
  $("#streakCount").textContent = calcStreak();
}

/** Redraws everything that depends on the task data */
function render() {
  renderTaskViews();
  renderHeader();
  renderCounts();
  refreshTimerTasks();                       // timer.js
  if (!$("#statsView").hidden) renderStats(); // stats.js
}

/* ---------- 6. VIEWS & NAVIGATION ---------- */
function showView(view, category = null) {
  state.view = view;
  state.category = category;
  const isTaskView = view !== "stats" && view !== "focus";

  $("#tasksView").hidden = !isTaskView;
  $("#statsView").hidden = view !== "stats";
  $("#focusView").hidden = view !== "focus";

  $$(".nav-item").forEach((btn) => {
    const active = category ? btn.dataset.category === category : btn.dataset.view === view;
    btn.classList.toggle("active", active);
  });

  closeSidebar();
  render();
}

function openSidebar()  { $("#sidebar").classList.add("open"); $("#sidebarOverlay").classList.add("show"); }
function closeSidebar() { $("#sidebar").classList.remove("open"); $("#sidebarOverlay").classList.remove("show"); }

/* ---------- 7. MODAL (ADD / EDIT) ---------- */
function openModal(id = null) {
  const t = id ? findTask(id) : null;
  state.editingId = t ? t.id : null;

  const defaultDate = state.view === "upcoming" && !state.category ? addDays(todayStr(), 1) : todayStr();
  $("#modalTitle").textContent = t ? "Edit Task" : "New Task";
  $("#saveBtn").textContent = t ? "Save Changes" : "Add Task";
  $("#fTitle").value = t ? t.title : $("#quickAddInput").value.trim();
  $("#fDesc").value = t ? t.desc : "";
  $("#fDate").value = t ? t.date : defaultDate;
  $("#fTime").value = t ? t.time : "";
  document.querySelector(`input[name="priority"][value="${t ? t.priority : "Medium"}"]`).checked = true;
  $("#fCategory").value = t ? t.category : state.category || "Study";
  $("#fRecur").value = t ? t.recur : "none";
  $("#formError").textContent = "";

  $("#modal").hidden = false;
  setTimeout(() => $("#fTitle").focus(), 50);
}

function closeModal() {
  $("#modal").hidden = true;
  state.editingId = null;
}

function handleFormSubmit(e) {
  e.preventDefault();
  const title = $("#fTitle").value.trim();
  const date = $("#fDate").value;
  if (!title) { $("#formError").textContent = "Please enter a task title."; $("#fTitle").focus(); return; }
  if (!date)  { $("#formError").textContent = "Please choose a date."; $("#fDate").focus(); return; }

  const data = {
    title,
    desc: $("#fDesc").value.trim(),
    date,
    time: $("#fTime").value,
    priority: document.querySelector('input[name="priority"]:checked').value,
    category: $("#fCategory").value,
    recur: $("#fRecur").value,
  };

  if (state.editingId) {
    const t = findTask(state.editingId);
    if (t.date !== data.date || t.time !== data.time) t.notified = false; // re-arm the reminder
    Object.assign(t, data);
    toast("Task updated ✏️");
  } else {
    state.tasks.push(makeTask(data));
    $("#quickAddInput").value = "";
    toast("Task added ✨");
  }
  saveTasks();
  closeModal();
  render();
}

function handleQuickAdd(e) {
  e.preventDefault();
  const text = $("#quickAddInput").value.trim();
  if (!text) { $("#quickAddInput").focus(); return; }
  const data = parseQuickAdd(text);
  if (!data.title) { toast("Please type a task name, not just tags 🙂"); return; }

  if (!data.date && state.view === "upcoming" && !state.category) data.date = addDays(todayStr(), 1);
  if (!data.category && state.category) data.category = state.category;
  if (!data.category) data.category = "Personal";

  state.tasks.push(makeTask(data));
  saveTasks();
  $("#quickAddInput").value = "";
  render();
  toast(`Added “${data.title}” ✨`);
}

/* ---------- 8. DRAG & DROP REORDERING ---------- */
function setupDragAndDrop(listEl) {
  let dragged = null;

  listEl.addEventListener("dragstart", (e) => {
    const li = e.target.closest(".task");
    if (!li || li.getAttribute("draggable") !== "true") return;
    dragged = li;
    li.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", li.dataset.id); // required by Firefox
  });

  listEl.addEventListener("dragover", (e) => {
    if (!dragged) return;
    e.preventDefault();
    const target = e.target.closest(".task");
    if (!target || target === dragged) return;
    const rect = target.getBoundingClientRect();
    const after = e.clientY > rect.top + rect.height / 2;
    listEl.insertBefore(dragged, after ? target.nextSibling : target);
  });

  listEl.addEventListener("drop", (e) => e.preventDefault());

  listEl.addEventListener("dragend", () => {
    if (!dragged) return;
    dragged.classList.remove("dragging");
    dragged = null;
    // Give the visible tasks their new order, reusing their existing order numbers
    const ids = [...listEl.querySelectorAll(".task")].map((li) => li.dataset.id);
    const orders = ids.map((id) => findTask(id).order).sort((a, b) => a - b);
    ids.forEach((id, i) => { findTask(id).order = orders[i]; });
    saveTasks();
    render();
  });
}

/* ---------- 9. REMINDERS & NOTIFICATIONS ---------- */
function notify(title, body = "") {
  toast(title);
  if ("Notification" in window && Notification.permission === "granted") {
    try { new Notification(title, { body }); } catch { /* some browsers block it */ }
  }
}

function checkReminders() {
  const today = todayStr();
  const now = toMinutes(nowHM());
  let changed = false;

  state.tasks.forEach((t) => {
    if (t.done || t.notified || !t.time || t.date !== today) return;
    const due = toMinutes(t.time);
    if (due <= now) {
      t.notified = true;
      changed = true;
      // Only alert for tasks that became due in the last 30 minutes
      if (now - due <= 30) notify(`⏰ Due now: ${t.title}`, t.desc || "Time to get this done!");
    }
  });

  if (changed) { saveTasks(); render(); }
}

function updateNotifyButton() {
  const btn = $("#notifyBtn");
  if (!("Notification" in window)) { btn.hidden = true; return; }
  if (Notification.permission === "granted") {
    btn.textContent = "🔔 Reminders on";
    btn.classList.add("enabled");
  } else if (Notification.permission === "denied") {
    btn.textContent = "🔕 Reminders blocked";
  }
}

/* ---------- 10. THEME ---------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("#themeBtn").textContent = theme === "dark" ? "☀️" : "🌙";
  localStorage.setItem(STORAGE.theme, theme);
  if (!$("#statsView").hidden) drawWeekChart(); // chart colours follow the theme
}
function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
}

/* ---------- 11. EXPORT / IMPORT ---------- */
function exportData() {
  const data = { app: "DayFlow", exportedAt: new Date().toISOString(), tasks: state.tasks, history: state.history };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `dayflow-backup-${todayStr()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  toast("📤 Backup downloaded");
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!Array.isArray(data.tasks)) throw new Error("Invalid file");
      if (!confirm(`Replace your current tasks with ${data.tasks.length} tasks from this backup?`)) return;
      state.tasks = data.tasks;
      state.history = data.history || {};
      saveTasks();
      saveHistory();
      render();
      toast("📥 Backup restored");
    } catch {
      toast("❌ That file is not a valid DayFlow backup");
    }
  };
  reader.readAsText(file);
}

/* ---------- 12. TOASTS & CONFETTI ---------- */
function toast(message, options = {}) {
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  if (options.actionLabel) {
    const btn = document.createElement("button");
    btn.textContent = options.actionLabel;
    btn.onclick = () => { options.onAction(); el.remove(); };
    el.appendChild(btn);
  }
  $("#toastContainer").appendChild(el);
  setTimeout(() => {
    el.classList.add("hide");
    setTimeout(() => el.remove(), 300);
  }, options.actionLabel ? 5000 : 3000);
}

function launchConfetti() {
  const canvas = $("#confetti");
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvas.hidden = false;

  const colors = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#3b82f6"];
  const pieces = Array.from({ length: 160 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * canvas.height * 0.5,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 8,
    vx: -2 + Math.random() * 4,
    vy: 2 + Math.random() * 4,
    rot: Math.random() * Math.PI,
    vr: -0.2 + Math.random() * 0.4,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  const start = performance.now();
  function frame(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach((p) => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    if (now - start < 3500) requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.hidden = true; }
  }
  requestAnimationFrame(frame);
}

/* ---------- 13. EVENT LISTENERS & START-UP ---------- */
function setupEvents() {
  // Sidebar navigation
  $$(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.search = "";
      $("#searchInput").value = "";
      if (btn.dataset.category) showView("all", btn.dataset.category);
      else showView(btn.dataset.view);
    });
  });

  // Task buttons (one listener for all tasks = "event delegation")
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    const li = btn && btn.closest(".task");
    if (!li) return;
    const id = li.dataset.id;
    const actions = { toggle: toggleTask, pin: togglePin, focus: startFocusOn, edit: openModal, delete: deleteTask };
    actions[btn.dataset.action]?.(id);
  });

  // Double-click a task to edit it
  document.addEventListener("dblclick", (e) => {
    const li = e.target.closest(".task");
    if (li && !e.target.closest("button")) openModal(li.dataset.id);
  });

  // Search, filter, sort
  $("#searchInput").addEventListener("input", (e) => {
    state.search = e.target.value;
    if (!$("#tasksView").hidden) render();
    else showView("today");
  });
  $("#priorityFilter").addEventListener("change", (e) => { state.priority = e.target.value; render(); });
  $("#sortSelect").addEventListener("change", (e) => { state.sort = e.target.value; render(); });

  // Adding tasks
  $("#quickAddForm").addEventListener("submit", handleQuickAdd);
  $("#addBtn").addEventListener("click", () => openModal());
  $("#taskForm").addEventListener("submit", handleFormSubmit);
  $("#closeModal").addEventListener("click", closeModal);
  $("#cancelBtn").addEventListener("click", closeModal);
  $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });

  // Drag & drop
  setupDragAndDrop($("#taskList"));
  setupDragAndDrop($("#top3List"));

  // Theme, sidebar, notifications
  $("#themeBtn").addEventListener("click", toggleTheme);
  $("#menuBtn").addEventListener("click", openSidebar);
  $("#sidebarOverlay").addEventListener("click", closeSidebar);
  $("#notifyBtn").addEventListener("click", async () => {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    updateNotifyButton();
    toast(result === "granted" ? "🔔 Reminders enabled!" : "Reminders were not allowed");
  });

  // Export / import
  $("#exportBtn").addEventListener("click", exportData);
  $("#importBtn").addEventListener("click", () => $("#importFile").click());
  $("#importFile").addEventListener("change", (e) => {
    if (e.target.files[0]) importData(e.target.files[0]);
    e.target.value = "";
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeModal(); closeSidebar(); return; }
    const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName);
    if (typing || e.ctrlKey || e.metaKey || e.altKey || !$("#modal").hidden) return;
    const key = e.key.toLowerCase();
    if (key === "n") { e.preventDefault(); openModal(); }
    else if (key === "/") { e.preventDefault(); if ($("#tasksView").hidden) showView("today"); $("#searchInput").focus(); }
    else if (key === "d") { toggleTheme(); }
  });
}

let lastRenderedDate = todayStr();

function init() {
  const savedTheme = localStorage.getItem(STORAGE.theme);
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(savedTheme || (prefersDark ? "dark" : "light"));

  if (state.tasks === null) seedDemoTasks();

  setupEvents();
  setupTimer();      // timer.js
  updateNotifyButton();
  render();
  checkReminders();

  // Every 30 seconds: check reminders and refresh if the day has changed
  setInterval(() => {
    checkReminders();
    if (todayStr() !== lastRenderedDate) { lastRenderedDate = todayStr(); render(); }
  }, 30000);
}

window.addEventListener("DOMContentLoaded", init);
