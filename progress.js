/* Summit Log: the Progress page (charts by day) and backup / restore. */

/* ---------- History ---------- */
// Heaviest weight per date for one exercise, oldest first.
function historyFor(exerciseId) {
  const points = [];
  for (const date of Object.keys(state.log).sort()) {
    const weights = state.log[date].lifts
      .flatMap((lift) => lift.exercises)
      .filter((x) => x.id === exerciseId)
      .map((x) => parseFloat(x.weight))
      .filter(Number.isFinite);
    if (weights.length) points.push({ date, weight: Math.max(...weights) });
  }
  return points;
}

// Every saved lift for one button, oldest first.
const savedLifts = (slot) =>
  Object.keys(state.log).sort().flatMap((date) => state.log[date].lifts.filter((x) => x.slot === slot));

// Days in the plan, plus any day that only exists in her history.
function progressDays() {
  const days = PLAN.days.filter((d) => !d.rest).map((d) => ({ id: d.id, name: d.name }));
  for (const record of Object.values(state.log)) {
    for (const lift of record.lifts) {
      if (!days.some((d) => d.id === lift.slot)) days.push({ id: lift.slot, name: lift.name });
    }
  }
  return days;
}

// A day's exercises: what's in the plan now, then anything she logged there before.
function exercisesOn(slot) {
  const list = (findDay(slot)?.exercises || []).map((x) => ({ id: x.id, name: x.name, old: false }));
  for (const lift of savedLifts(slot).reverse()) {
    for (const x of lift.exercises) {
      if (x.weight && !list.some((y) => y.id === x.id)) list.push({ id: x.id, name: x.name, old: true });
    }
  }
  return list;
}

/* ---------- Charts ---------- */
const monthDay = (key) => fromKey(key).toLocaleDateString("en-US", { month: "short", day: "numeric" });

function chart(points, name) {
  const W = 320, H = 140, left = 34, right = 14, top = 22, bottom = 22;
  const weights = points.map((p) => p.weight);
  const best = Math.max(...weights);
  const low = Math.max(0, Math.floor((Math.min(...weights) - 5) / 5) * 5);
  const high = Math.ceil((best + 5) / 5) * 5;
  const first = fromKey(points[0].date).getTime();
  const span = fromKey(points[points.length - 1].date).getTime() - first;
  const x = (p) => (span ? left + ((fromKey(p.date).getTime() - first) / span) * (W - left - right) : (left + W - right) / 2);
  const y = (w) => top + (1 - (w - low) / (high - low)) * (H - top - bottom);
  const record = points.find((p) => p.weight === best); // the day she first reached it

  const grid = [low, high]
    .map((w) => `<line class="gridline" x1="${left}" x2="${W - right}" y1="${y(w)}" y2="${y(w)}"/>
      <text x="${left - 6}" y="${y(w) + 4}" text-anchor="end">${w}</text>`)
    .join("");
  const line = points.map((p) => `${x(p).toFixed(1)},${y(p.weight).toFixed(1)}`).join(" ");
  const dots = points
    .map((p) => `<circle class="${p === record ? "best" : "dot"}" cx="${x(p)}" cy="${y(p.weight)}" r="${p === record ? 6.5 : 4}"/>`)
    .join("");
  // tall invisible strips, so a thumb doesn't have to hit the dot exactly
  const hits = points
    .map((p, i) => {
      const from = i ? (x(points[i - 1]) + x(p)) / 2 : 0;
      const to = i < points.length - 1 ? (x(p) + x(points[i + 1])) / 2 : W;
      return `<rect class="hit" x="${from}" y="0" width="${to - from}" height="${H}"
        data-read="${monthDay(p.date)}: ${p.weight} lb"/>`;
    })
    .join("");
  const labelX = Math.min(Math.max(x(record), left + 24), W - right - 24);
  const dates = span
    ? `<text x="${left}" y="${H - 6}">${monthDay(points[0].date)}</text>
       <text x="${W - right}" y="${H - 6}" text-anchor="end">${monthDay(points[points.length - 1].date)}</text>`
    : `<text x="${x(points[0])}" y="${H - 6}" text-anchor="middle">${monthDay(points[0].date)}</text>`;

  return `
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="${esc(name)}: personal best ${best} lb on ${monthDay(record.date)}, ${points.length} entries">
      ${grid}
      <polyline points="${line}"/>
      ${dots}
      <text class="best-label" x="${labelX}" y="${y(best) - 11}" text-anchor="middle">Best ${best}</text>
      ${dates}
      ${hits}
    </svg>`;
}

function exerciseProgress(ex) {
  const points = historyFor(ex.id);
  const note = ex.old ? '<p class="muted">No longer in the plan</p>' : "";
  if (!points.length) {
    return `<div class="card"><h3>${esc(ex.name)}</h3><p class="muted">No weights logged yet.</p></div>`;
  }
  const best = Math.max(...points.map((p) => p.weight));
  const bestDate = points.find((p) => p.weight === best).date;
  const rows = [...points].reverse()
    .map((p) => `<li><span>${shortDate(p.date)}</span><b>${p.weight} lb</b></li>`)
    .join("");
  return `
    <div class="card">
      <h3>${esc(ex.name)}</h3>
      ${note}
      <p class="pb"><b>${best} lb</b> <span class="muted">personal best · ${shortDate(bestDate)}</span></p>
      ${chart(points, ex.name)}
      <p class="readout muted" aria-live="polite">Tap the chart to see a date.</p>
      <details><summary>All entries (${points.length})</summary><ul class="summary">${rows}</ul></details>
    </div>`;
}

/* ---------- The page ---------- */
function renderProgress() {
  const days = progressDays();
  const day = days.find((d) => d.id === view().progressDay);
  $("sample-note").hidden = !PLAN.isSample;
  $("backup-card").hidden = Boolean(day);

  if (day) {
    $("progress").innerHTML = `
      <button type="button" class="wide back" data-back>‹ All days</button>
      <h2 class="section-title">${esc(day.name)}</h2>
      ${exercisesOn(day.id).map(exerciseProgress).join("")}`;
    return;
  }

  $("progress").innerHTML = `
    <h2 class="section-title">Personal bests</h2>
    ${days.map((d) => {
      const count = savedLifts(d.id).length;
      return `
        <button type="button" class="card day-row" data-progress="${esc(d.id)}">
          <span><b>${esc(d.name)}</b><small>${count ? `${count} workout${count === 1 ? "" : "s"} logged` : "Not logged yet"}</small></span>
          <i aria-hidden="true">›</i>
        </button>`;
    }).join("")}`;
  $("last-backup").textContent = state.lastBackup
    ? `Last backup: ${longDate(state.lastBackup)}.` : "You haven't made a backup yet.";
}

$("progress").addEventListener("click", (e) => {
  const open = e.target.closest("[data-progress]");
  if (open || e.target.closest("[data-back]")) {
    go({ progressDay: open ? open.dataset.progress : null });
    scrollTo(0, 0);
    return;
  }
  const hit = e.target.closest(".hit");
  if (hit) hit.closest(".card").querySelector(".readout").textContent = hit.dataset.read;
});

/* ---------- Backup ---------- */
function backupText() {
  return JSON.stringify({ app: "summit-log", version: 1, saved: todayKey(), log: state.log }, null, 2);
}

$("backup-btn").addEventListener("click", async () => {
  const name = `summit-log-backup-${todayKey()}.json`;
  const file = new File([backupText()], name, { type: "application/json" });
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }); // iPhone: choose "Save to Files"
    } else {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
  } catch (e) {
    if (e.name !== "AbortError") $("backup-status").textContent = "The backup could not be made. Please try again.";
    return;
  }
  state.lastBackup = todayKey();
  save();
  $("backup-status").textContent = "Backup made. Keep the file somewhere safe, like iCloud Drive.";
  renderProgress();
});

/* ---------- Restore ---------- */
// Reads a backup and keeps only what this app understands. Throws if it isn't one.
function readBackup(text) {
  const data = JSON.parse(text);
  const must = (ok) => { if (!ok) throw new Error("Not a Summit Log backup"); };
  const isText = (v) => typeof v === "string";
  must(data?.app === "summit-log" && data.version === 1 && data.log && typeof data.log === "object");

  const log = {};
  for (const [date, record] of Object.entries(data.log)) {
    must(/^\d{4}-\d{2}-\d{2}$/.test(date));
    must(Array.isArray(record.lifts) && Array.isArray(record.cardio) && record.cardio.every(isText));
    must(record.rest === null || isText(record.rest));
    log[date] = {
      lifts: record.lifts.map((lift) => {
        must(isText(lift.slot) && isText(lift.name) && Array.isArray(lift.exercises));
        return {
          slot: lift.slot,
          name: lift.name,
          exercises: lift.exercises.map(({ id, name, sets, reps, step, weight, done }) => {
            must(isText(id) && isText(name) && isText(weight) && /^\d*\.?\d*$/.test(weight));
            must(Number.isFinite(step));
            return { id, name, sets, reps, step, weight, done: Boolean(done) };
          }),
        };
      }),
      cardio: [...record.cardio],
      rest: record.rest,
    };
  }
  return log;
}

$("restore-btn").addEventListener("click", () => $("restore-file").click());

$("restore-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = ""; // so the same file can be picked again
  if (!file) return;
  let log;
  try {
    log = readBackup(await file.text());
  } catch (err) {
    $("backup-status").textContent = "That file isn't a Summit Log backup. Nothing was changed.";
    return;
  }
  const count = Object.keys(log).length;
  if (!(await askFirst("Restore this backup?",
    `It has ${count} day${count === 1 ? "" : "s"} of history and will replace everything in the app now.`, "Restore"))) return;
  state.log = log;
  save();
  $("backup-status").textContent = `Restored ${count} day${count === 1 ? "" : "s"}.`;
  renderProgress();
});
