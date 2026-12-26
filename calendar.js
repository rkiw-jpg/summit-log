/* Summit Log: the monthly calendar page, plus starting the app. */

// Where she is: page, month shown, selected date, and the workout being edited.
// Kept so she comes back to the same place if she closes the app.
function view() {
  const today = todayKey();
  if (!state.view || state.view.on !== today) {
    state.view = { on: today, page: "today", month: today.slice(0, 7), date: today, edit: null };
  }
  return state.view;
}

const icon = (name) => `<svg class="icon icon-${name}" aria-hidden="true"><use href="#i-${name}"/></svg>`;

/* ---------- Month grid ---------- */
function renderMonth() {
  const { month, date: selected } = view();
  const today = todayKey();
  const first = fromKey(`${month}-01`);
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const blanks = (first.getDay() + 6) % 7; // weeks start Monday

  $("month-title").textContent = first.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  $("next-month").disabled = month >= today.slice(0, 7);

  let cells = "<span></span>".repeat(blanks);
  for (let n = 1; n <= length; n++) {
    const key = `${month}-${String(n).padStart(2, "0")}`;
    const record = dayLog(key);
    const icons = record.rest
      ? icon("rest")
      : (record.lifts.length ? icon("lift") : "") + (record.cardio.length ? icon("cardio") : "");
    const words = record.rest ? "full rest day" : loggedText(record) || "nothing logged";
    cells += `
      <button type="button" class="date ${key === today ? "is-today" : ""}" data-date="${key}"
        aria-pressed="${key === selected}" aria-label="${longDate(key)}: ${words}" ${key > today ? "disabled" : ""}>
        <span>${n}</span><span class="icons">${icons}</span>
      </button>`;
  }
  $("grid").innerHTML = cells;
}

/* ---------- Details for the selected date ---------- */
function editorWorkout() {
  const { date, edit } = view();
  if (!edit) return null;
  const lift = dayLog(date).lifts.find((x) => x.slot === edit);
  if (!lift) return null;
  return { date, slot: edit, lift, entries: entriesOf(lift) };
}

const editorLast = (id) => {
  const { date, slot } = editorWorkout();
  return lastTime(id, date, date, slot);
};

function liftSummary(lift, date) {
  const rows = lift.exercises
    .map((x) => `
      <li>
        <span>${esc(x.name)}<small>${esc(x.sets)} sets × ${esc(repsText(x.reps))}</small></span>
        <b>${x.weight ? `${esc(x.weight)} lb` : "–"}${x.done ? ' <i aria-label="done">✓</i>' : ""}</b>
      </li>`)
    .join("");
  return `
    <div class="card">
      <h3>${icon("lift")} ${esc(lift.name)}</h3>
      <ul class="summary">${rows}</ul>
      <div class="pair">
        <button type="button" data-cal="edit" data-slot="${esc(lift.slot)}">Edit weights</button>
        <button type="button" data-cal="delete-lift" data-slot="${esc(lift.slot)}">Delete</button>
      </div>
    </div>`;
}

function renderDetail() {
  const { date } = view();
  const record = dayLog(date);
  const workout = editorWorkout();

  if (workout) {
    $("detail").innerHTML = `
      <h2 class="section-title">${esc(workout.lift.name)}</h2>
      <p class="day-hint">${longDate(date)}</p>
      <ol class="exercises" id="edit-list">
        ${workout.lift.exercises.map((ex) => exerciseCard(ex, workout.entries[ex.id] || {}, editorLast(ex.id))).join("")}
      </ol>
      <p class="status">Changes save automatically.</p>
      <button type="button" class="primary" data-cal="done">Done</button>`;
    return;
  }

  let html = `<h2 class="section-title">${longDate(date)}</h2>`;

  if (record.rest) {
    html += `
      <div class="card">
        <h3>${icon("rest")} Full rest day</h3>
        <button type="button" class="wide" data-cal="delete-rest">Delete</button>
      </div>`;
  }
  html += record.lifts.map((lift) => liftSummary(lift, date)).join("");
  if (record.cardio.length) {
    const names = record.cardio.map((slot) => findDay(slot)?.name).filter(Boolean).join(", ");
    html += `
      <div class="card">
        <h3>${icon("cardio")} Cardio done</h3>
        ${names ? `<p class="muted">Logged under ${esc(names)}</p>` : ""}
        <button type="button" class="wide" data-cal="delete-cardio">Delete</button>
      </div>`;
  }
  if (!record.rest && !record.lifts.length && !record.cardio.length) {
    html += '<p class="day-hint">Nothing logged on this date.</p>';
  }

  $("detail").innerHTML = html;
}

function renderCalendar() {
  renderMonth();
  renderDetail();
}

/* ---------- Switching pages ---------- */
function render() {
  shownDate = todayKey();
  const { page } = view();
  document.body.dataset.page = page;
  $("today-date").textContent = longDate(shownDate);
  $("page-title").textContent = { today: "Today", calendar: "Calendar", progress: "Progress" }[page];
  $("page-today").hidden = page !== "today";
  $("page-calendar").hidden = page !== "calendar";
  $("page-progress").hidden = page !== "progress";
  document.querySelectorAll("[data-page]").forEach((b) =>
    b.setAttribute("aria-current", b.dataset.page === page ? "page" : "false"));
  renderTheme();
  if (page === "today") renderToday();
  else if (page === "progress") renderProgress();
  else {
    $("sample-note").hidden = !PLAN.isSample;
    renderCalendar();
  }
}

function go(changes) {
  Object.assign(view(), changes);
  save();
  render();
}

document.querySelector(".tabs").addEventListener("click", (e) => {
  const button = e.target.closest("[data-page]");
  if (!button) return;
  go({ page: button.dataset.page });
  scrollTo(0, 0);
});

function changeMonth(step) {
  const d = fromKey(`${view().month}-01`);
  d.setMonth(d.getMonth() + step);
  const month = dateKey(d).slice(0, 7);
  // select today in the current month, otherwise the 1st
  const date = month === todayKey().slice(0, 7) ? todayKey() : `${month}-01`;
  go({ month, date, edit: null });
}
$("prev-month").addEventListener("click", () => changeMonth(-1));
$("next-month").addEventListener("click", () => changeMonth(1));
$("go-today").addEventListener("click", () =>
  go({ month: todayKey().slice(0, 7), date: todayKey(), edit: null }));

$("grid").addEventListener("click", (e) => {
  const button = e.target.closest("[data-date]");
  if (!button || button.disabled) return;
  go({ date: button.dataset.date, edit: null });
  $("detail").scrollIntoView({ behavior: "smooth", block: "nearest" });
});

/* ---------- Fixing and deleting ---------- */
bindExerciseList($("detail"), () => {
  const { date, slot, lift, entries } = editorWorkout();
  return {
    exercises: lift.exercises,
    last: editorLast,
    update(id, changes) {
      entries[id] = { weight: "", done: false, ...entries[id], ...changes };
      const record = dayLog(date);
      const saved = { ...lift, exercises: snapshot(lift.exercises, entries) };
      setDayLog(date, { ...record, lifts: record.lifts.map((x) => (x.slot === slot ? saved : x)) });
    },
  };
});

$("detail").addEventListener("click", async (e) => {
  const button = e.target.closest("[data-cal]");
  if (!button) return;
  const action = button.dataset.cal;
  const slot = button.dataset.slot;
  const { date } = view();
  const record = dayLog(date);
  const when = longDate(date);

  if (action === "edit") return go({ edit: slot });

  if (action === "done") {
    go({ edit: null });
    $("detail").scrollIntoView();
    return;
  }

  if (action === "delete-lift") {
    const lift = record.lifts.find((x) => x.slot === slot);
    if (!(await askFirst(`Delete ${lift.name}?`, `This removes that workout from ${when}.`, "Delete"))) return;
    setDayLog(date, { ...record, lifts: record.lifts.filter((x) => x.slot !== slot) });
  }
  if (action === "delete-cardio") {
    if (!(await askFirst("Delete cardio?", `This removes cardio from ${when}.`, "Delete"))) return;
    setDayLog(date, { ...record, cardio: [] });
  }
  if (action === "delete-rest") {
    if (!(await askFirst("Delete rest day?", `This removes the rest day from ${when}.`, "Delete"))) return;
    setDayLog(date, { ...record, rest: null });
  }
  render();
});

/* ---------- Start the app ---------- */
// If the app was left open overnight, redraw for the new day.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && todayKey() !== shownDate) render();
});

// A typo in plan.js shows this message instead of a blank screen.
if (typeof PLAN === "undefined") {
  document.querySelector("main").innerHTML =
    '<p class="notice">The training plan could not load. Your saved history is safe. Please tell your coach.</p>';
} else {
  render();
}

// Offline support (only works from a web address, not a file on a computer).
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(console.warn);

// Ask the phone not to clear her history when it is low on space.
navigator.storage?.persist?.();
