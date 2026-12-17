/* =========================================================
   DayFlow – Pomodoro Focus Timer (timer.js)
   25 min focus → 5 min break. Every 4th break is 15 min.
   Finished focus sessions are added to the chosen task
   and to today's statistics.
   ========================================================= */

const TIMER_MODES = {
  focus: { seconds: 25 * 60, label: "Time to focus 💪" },
  short: { seconds: 5 * 60,  label: "Short break ☕" },
  long:  { seconds: 15 * 60, label: "Long break 🌿" },
};
const TIMER_RING = 2 * Math.PI * 110; // circumference of the timer circle

const timer = {
  mode: "focus",
  remaining: TIMER_MODES.focus.seconds, // seconds left
  running: false,
  endAt: 0,          // timestamp when the session ends (keeps time accurate)
  intervalId: null,
};

function setTimerMode(mode) {
  stopInterval();
  timer.mode = mode;
  timer.remaining = TIMER_MODES[mode].seconds;
  document.body.dataset.timerMode = mode;
  $$(".mode-tab").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  $("#timerModeLabel").textContent = TIMER_MODES[mode].label;
  $("#timerStart").textContent = "▶ Start";
  updateTimerDisplay();
}

function startTimer() {
  if (timer.running) return;
  timer.running = true;
  timer.endAt = Date.now() + timer.remaining * 1000;
  timer.intervalId = setInterval(tick, 250);
  $("#timerStart").textContent = "⏸ Pause";
  tick();
}

function pauseTimer() {
  if (!timer.running) return;
  stopInterval();
  $("#timerStart").textContent = "▶ Resume";
  updateTimerDisplay();
}

function stopInterval() {
  if (timer.running) timer.remaining = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
  timer.running = false;
  clearInterval(timer.intervalId);
  document.title = DEFAULT_TITLE;
}

function resetTimer() {
  setTimerMode(timer.mode);
}

function tick() {
  timer.remaining = Math.max(0, Math.ceil((timer.endAt - Date.now()) / 1000));
  updateTimerDisplay();
  if (timer.remaining <= 0) completeSession();
}

function updateTimerDisplay() {
  const mm = String(Math.floor(timer.remaining / 60)).padStart(2, "0");
  const ss = String(timer.remaining % 60).padStart(2, "0");
  $("#timerDisplay").textContent = `${mm}:${ss}`;

  const total = TIMER_MODES[timer.mode].seconds;
  $("#timerRing").style.strokeDashoffset = TIMER_RING * (1 - timer.remaining / total);

  // Show the countdown in the browser tab while running
  if (timer.running) document.title = `${mm}:${ss} · ${timer.mode === "focus" ? "Focus" : "Break"} – DayFlow`;
}

function completeSession() {
  stopInterval();
  playChime();

  if (timer.mode === "focus") {
    const minutes = TIMER_MODES.focus.seconds / 60;
    const today = dayHistory(todayStr());
    today.focus += minutes;
    today.sessions = (today.sessions || 0) + 1;

    const task = findTask($("#timerTask").value);
    if (task) task.focusMinutes = (task.focusMinutes || 0) + minutes;

    saveTasks();
    saveHistory();
    notify("🍅 Focus session complete!",
      task ? `${minutes} minutes on “${task.title}”. Take a break!` : "Great job! Take a break.");
    setTimerMode(today.sessions % 4 === 0 ? "long" : "short");
  } else {
    notify("⏰ Break is over", "Ready for another focus session?");
    setTimerMode("focus");
  }
  render();
}

/** Called when the 🍅 button on a task is clicked */
function startFocusOn(taskId) {
  showView("focus");
  if (!timer.running) setTimerMode("focus");
  $("#timerTask").value = taskId;
  const task = findTask(taskId);
  if (task) toast(`🍅 Focusing on “${task.title}” – press Start`);
}

/** Keeps the task dropdown and today's summary up to date */
function refreshTimerTasks() {
  const select = $("#timerTask");
  const current = select.value;
  const pending = state.tasks.filter((t) => !t.done).sort((a, b) => a.order - b.order);

  select.innerHTML = `<option value="">— No specific task —</option>` +
    pending.map((t) => `<option value="${t.id}">${escapeHtml(t.title)}</option>`).join("");
  select.value = pending.some((t) => t.id === current) ? current : "";

  const h = state.history[todayStr()] || {};
  $("#focusToday").textContent = `Today: ${h.sessions || 0} sessions · ${h.focus || 0} min focused`;
}

/** Short three-note chime made with the Web Audio API (no sound files needed) */
function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880, 990].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.25;
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  } catch { /* audio not supported */ }
}

function setupTimer() {
  $$(".mode-tab").forEach((btn) => btn.addEventListener("click", () => setTimerMode(btn.dataset.mode)));
  $("#timerStart").addEventListener("click", () => (timer.running ? pauseTimer() : startTimer()));
  $("#timerReset").addEventListener("click", resetTimer);
  setTimerMode("focus");
}
