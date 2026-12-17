/* =========================================================
   DayFlow – Statistics (stats.js)
   Streak, daily productivity score, 7-day bar chart
   (drawn on an HTML canvas, no libraries) and category progress.
   ========================================================= */

/** Number of days in a row with at least one completed task */
function calcStreak() {
  let day = todayStr();
  // If nothing is finished yet today, the streak continues from yesterday
  if (!(state.history[day] && state.history[day].done > 0)) day = addDays(day, -1);
  let streak = 0;
  while (state.history[day] && state.history[day].done > 0) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

/**
 * Productivity score out of 100:
 *   60 points – share of today's tasks completed
 *   25 points – focus minutes today (100 minutes = full marks)
 *   15 points – streak (7 days = full marks)
 */
function calcScore() {
  const today = todayStr();
  const todays = state.tasks.filter((t) => t.date === today);
  const done = todays.filter((t) => t.done).length;
  const focusMin = (state.history[today] && state.history[today].focus) || 0;
  const streak = calcStreak();

  const parts = {
    tasks:  { points: Math.round((todays.length ? done / todays.length : 0) * 60), max: 60,
              note: `${done} of ${todays.length} tasks done today` },
    focus:  { points: Math.round(Math.min(focusMin / 100, 1) * 25), max: 25,
              note: `${focusMin} of 100 focus minutes` },
    streak: { points: Math.round(Math.min(streak / 7, 1) * 15), max: 15,
              note: `${streak} of 7 streak days` },
  };
  const total = parts.tasks.points + parts.focus.points + parts.streak.points;
  return { total, parts };
}

function renderStats() {
  const score = calcScore();
  const history = Object.values(state.history);
  const totalDone = history.reduce((sum, d) => sum + (d.done || 0), 0);
  const totalFocus = history.reduce((sum, d) => sum + (d.focus || 0), 0);

  $("#statScore").textContent = score.total;
  $("#statStreak").textContent = calcStreak();
  $("#statCompleted").textContent = totalDone;
  $("#statFocus").textContent = totalFocus >= 60
    ? `${Math.floor(totalFocus / 60)}h ${totalFocus % 60}m` : `${totalFocus}m`;

  // Score breakdown
  const labels = { tasks: "✅ Tasks completed", focus: "🍅 Focus time", streak: "🔥 Streak" };
  $("#scoreBreakdown").innerHTML = Object.entries(score.parts).map(([key, p]) => `
    <div class="cat-row">
      <div class="cat-row-head"><span>${labels[key]}</span><span><b>${p.points}</b> / ${p.max}</span></div>
      <div class="bar"><div class="bar-fill" style="width:${(p.points / p.max) * 100}%"></div></div>
      <p class="score-note">${p.note}</p>
    </div>`).join("");

  // Category progress
  $("#categoryBars").innerHTML = Object.keys(CATEGORY_ICON).map((cat) => {
    const all = state.tasks.filter((t) => t.category === cat);
    const done = all.filter((t) => t.done).length;
    const pct = all.length ? Math.round((done / all.length) * 100) : 0;
    return `
      <div class="cat-row">
        <div class="cat-row-head"><span>${CATEGORY_ICON[cat]} ${cat}</span><span>${done}/${all.length} · ${pct}%</span></div>
        <div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>
      </div>`;
  }).join("");

  drawWeekChart();
}

/** Bar chart of tasks completed during the last 7 days */
function drawWeekChart() {
  const canvas = $("#weekChart");
  if (!canvas || canvas.offsetParent === null) return; // not visible

  const dpr = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = 240;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = addDays(todayStr(), -i);
    days.push({ date, value: (state.history[date] && state.history[date].done) || 0 });
  }
  const max = Math.max(4, ...days.map((d) => d.value));

  const pad = { top: 26, bottom: 30, left: 8, right: 8 };
  const chartH = height - pad.top - pad.bottom;
  const slot = (width - pad.left - pad.right) / 7;
  const barW = Math.min(44, slot * 0.55);

  // Horizontal grid lines
  ctx.strokeStyle = color("--border");
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (chartH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(width - pad.right, y);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  days.forEach((d, i) => {
    const x = pad.left + slot * i + (slot - barW) / 2;
    const barH = d.value ? Math.max(8, (chartH * d.value) / max) : 4;
    const y = pad.top + chartH - barH;

    if (d.value) {
      const grad = ctx.createLinearGradient(0, y, 0, y + barH);
      grad.addColorStop(0, color("--accent"));
      grad.addColorStop(1, color("--primary"));
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = color("--surface-2");
    }
    roundedBar(ctx, x, y, barW, barH, 8);

    // Value above the bar
    if (d.value) {
      ctx.fillStyle = color("--text");
      ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(d.value, x + barW / 2, y - 8);
    }

    // Day label under the bar
    const isToday = i === 6;
    ctx.fillStyle = isToday ? color("--primary") : color("--muted");
    ctx.font = `${isToday ? 700 : 500} 12px 'Segoe UI', system-ui, sans-serif`;
    const label = isToday ? "Today" : new Date(d.date + "T00:00").toLocaleDateString(undefined, { weekday: "short" });
    ctx.fillText(label, x + barW / 2, height - 8);
  });
}

/** Draws a bar with rounded top corners */
function roundedBar(ctx, x, y, w, h, r) {
  r = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
}

window.addEventListener("resize", () => {
  if (!$("#statsView").hidden) drawWeekChart();
});
