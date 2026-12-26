/* Summit Log: saved data and the Today screen. The calendar is in calendar.js.
   The plan itself lives in plan.js. */

// Unique name for this app's saved data, so it can't collide with another app.
// Never change it: her whole history is filed under this name.
const STORE_KEY = "rainier-summit-log:v1";

/* ---------- Dates (always the phone's local time) ---------- */
function dateKey(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function fromKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12); // noon avoids daylight-saving surprises
}
function addDays(d, n) {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}
function mondayOf(d) {
  return addDays(d, -((d.getDay() + 6) % 7));
}
const todayKey = () => dateKey(new Date());
const shortDate = (key) =>
  fromKey(key).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const longDate = (key) =>
  fromKey(key).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
const weekKeys = () => {
  const monday = mondayOf(new Date());
  return [0, 1, 2, 3, 4, 5, 6].map((i) => dateKey(addDays(monday, i)));
};

/* ---------- Saving ----------
   Everything is filed under the date it happened:
   state.log["2026-06-01"] = {
     lifts:  [{ slot: "lower-a", name: "Lower A", exercises: [ ...copy of that day... ] }],
     cardio: ["lower-a"],   // which button(s) logged it
     rest:   null           // or the button that logged a full rest day
   }
   Each saved workout keeps its own copy of names, sets and reps, so changing
   plan.js later never changes old calendar entries.
   Everything is saved the moment she taps or types.
*/
const FROM_CALENDAR = "calendar"; // cardio or rest added on the calendar, not from a button

function emptyState() {
  return { log: {}, picked: null, view: null, theme: "auto" };
}

const emptyDay = () => ({ lifts: [], cardio: [], rest: null });
const dayLog = (date) => state.log[date] || emptyDay();

function setDayLog(date, record) {
  if (!record.lifts.length && !record.cardio.length && !record.rest) delete state.log[date];
  else state.log[date] = record;
  save();
}

// A saved copy of a workout: what was in the plan, plus what she entered.
function snapshot(exercises, entries) {
  return exercises.map(({ id, name, sets, reps, step }) => ({
    id, name, sets, reps, step,
    weight: entries[id]?.weight || "",
    done: Boolean(entries[id]?.done),
  }));
}
const entriesOf = (lift) =>
  Object.fromEntries((lift?.exercises || []).map((x) => [x.id, { weight: x.weight, done: x.done }]));
const hasEntry = (entries) => Object.values(entries).some((x) => x.done || x.weight !== "");

// The first version of this app filed lifts by week. Carry them over by date.
function fromOldFormat(saved) {
  const log = {};
  for (const week of Object.values(saved.weeks)) {
    for (const [slot, record] of Object.entries(week)) {
      const plan = PLAN.days.find((d) => d.id === slot);
      if (!record.lift || !plan?.exercises) continue;
      const day = (log[record.lift.date] ||= emptyDay());
      day.lifts.push({ slot, name: plan.name, exercises: snapshot(plan.exercises, record.lift.entries) });
    }
  }
  return log;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved?.log) return { ...emptyState(), ...saved };
    if (saved?.weeks) return { ...emptyState(), ...saved, log: fromOldFormat(saved) };
  } catch (e) {
    console.warn("Could not read saved data", e);
  }
  return emptyState();
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
    $("save-warning").hidden = true;
  } catch (e) {
    $("save-warning").hidden = false;
  }
}

/* ---------- Helpers ---------- */
const $ = (id) => document.getElementById(id);
const esc = (text) =>
  String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

let state = loadState();
let shownDate = todayKey();

// "10" -> "10 reps", "10 each leg" -> "10 reps each leg", "40 m" stays "40 m".
const repsText = (reps) => String(reps).replace(/^([\d–-]+)(?=$| each)/, "$1 reps");

// Keep only digits and one decimal point.
function cleanWeight(text) {
  const [whole, ...rest] = text.replace(",", ".").replace(/[^\d.]/g, "").split(".");
  return (rest.length ? `${whole}.${rest.join("")}` : whole).slice(0, 6);
}

function askFirst(title, text, yesLabel) {
  return new Promise((resolve) => {
    const box = $("confirm");
    $("confirm-title").textContent = title;
    $("confirm-text").textContent = text;
    $("confirm-yes").textContent = yesLabel;
    let answer = false;
    $("confirm-yes").onclick = () => { answer = true; box.close(); };
    $("confirm-no").onclick = () => box.close();
    box.onclose = () => resolve(answer);
    box.showModal();
  });
}

// Most recent weight for an exercise up to a date, ignoring the workout on screen.
function lastTime(exerciseId, upTo, skipDate, skipSlot) {
  for (const date of Object.keys(state.log).filter((d) => d <= upTo).sort().reverse()) {
    for (const lift of [...state.log[date].lifts].reverse()) {
      if (date === skipDate && lift.slot === skipSlot) continue;
      const weight = lift.exercises.find((x) => x.id === exerciseId)?.weight;
      if (weight) return { weight, date };
    }
  }
  return null;
}

/* ---------- Exercise cards (used by Today and the calendar) ---------- */
function exerciseCard(ex, entry, last) {
  return `
    <li class="card" data-id="${esc(ex.id)}">
      <div class="ex-head">
        <div>
          <h3>${esc(ex.name)}</h3>
          <p class="sets">${esc(ex.sets)} sets × ${esc(repsText(ex.reps))}</p>
          <p class="last">${last ? `Last: <b>${esc(last.weight)} lb</b> · ${shortDate(last.date)}` : "No weight logged yet"}</p>
        </div>
        <button type="button" class="check" data-act="check" aria-pressed="${Boolean(entry.done)}"
          aria-label="${esc(ex.name)} done">✓</button>
      </div>
      <div class="stepper">
        <button type="button" data-act="minus" aria-label="Lower weight by ${esc(ex.step)} lb">−</button>
        <label class="field">
          <input type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off"
            value="${esc(entry.weight || "")}" placeholder="–" aria-label="${esc(ex.name)} weight in pounds">
          <span>lb</span>
        </label>
        <button type="button" data-act="plus" aria-label="Raise weight by ${esc(ex.step)} lb">+</button>
      </div>
      <button type="button" class="same" data-act="same" ${last ? "" : "disabled"}>Same as last time</button>
    </li>`;
}

// Makes +, -, same as last time, check-off and typing work inside a list.
// context() returns { exercises, last(id), update(id, changes) }.
function bindExerciseList(list, context) {
  list.addEventListener("click", (e) => {
    const button = e.target.closest("[data-act]");
    const card = button?.closest("li[data-id]");
    if (!card) return;
    const id = card.dataset.id;
    const { exercises, last, update } = context();
    const input = card.querySelector("input");
    const before = last(id);
    const act = button.dataset.act;

    if (act === "check") {
      const done = button.getAttribute("aria-pressed") !== "true";
      button.setAttribute("aria-pressed", done);
      update(id, { done });
      return;
    }
    if (act === "same") {
      input.value = before.weight;
    } else {
      const step = exercises.find((x) => x.id === id).step;
      // from an empty box, + and - start at last time's weight
      const from = parseFloat(input.value || before?.weight || 0) || 0;
      const to = Math.max(0, from + (act === "plus" ? step : -step));
      input.value = String(Math.round(to * 100) / 100);
    }
    update(id, { weight: input.value });
  });

  list.addEventListener("input", (e) => {
    const card = e.target.closest("li[data-id]");
    if (!card) return;
    e.target.value = cleanWeight(e.target.value);
    context().update(card.dataset.id, { weight: e.target.value });
  });

  list.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("input")) e.target.blur();
  });
}

/* ---------- This week, by button ---------- */
const findDay = (id) => PLAN.days.find((d) => d.id === id);

// What a button has logged this week, and on which dates.
function marks(slot) {
  const found = { lift: null, liftDate: null, cardioDate: null, restDate: null };
  for (const date of weekKeys()) {
    const record = dayLog(date);
    const lift = record.lifts.find((x) => x.slot === slot);
    if (lift) Object.assign(found, { lift, liftDate: date });
    if (record.cardio.includes(slot)) found.cardioDate = date;
    if (record.rest === slot) found.restDate = date;
  }
  return found;
}

// The first button in order that isn't finished this week.
function suggestedDay() {
  return PLAN.days.find((d) => {
    const m = marks(d.id);
    return d.rest ? !m.restDate && !m.cardioDate : !m.lift;
  });
}

function selectedDay() {
  const picked = state.picked && state.picked.date === todayKey() ? findDay(state.picked.day) : null;
  return picked
    || PLAN.days.find((d) => marks(d.id).liftDate === todayKey())
    || suggestedDay()
    || PLAN.days[PLAN.days.length - 1];
}

// Today's workout for the selected button. Once logged it keeps its own copy of
// the exercises. Earlier days are never changed from this screen.
function todayWorkout() {
  const day = selectedDay();
  const lift = dayLog(todayKey()).lifts.find((x) => x.slot === day.id);
  return { day, lift, exercises: lift ? lift.exercises : day.exercises || [], entries: entriesOf(lift) };
}

const todayLast = (id) => lastTime(id, todayKey(), todayKey(), selectedDay().id);

/* ---------- Drawing the Today screen ---------- */
function renderTheme() {
  const root = document.documentElement;
  if (state.theme === "auto") delete root.dataset.theme;
  else root.dataset.theme = state.theme;
  const label = { auto: "Auto", light: "Light", dark: "Dark" }[state.theme];
  $("theme-btn").textContent = label;
  $("theme-btn").setAttribute("aria-label", `Appearance: ${label}. Tap to change.`);
}

function renderWeek() {
  const monday = mondayOf(new Date());
  const counts = { lift: 0, cardio: 0, rest: 0 };
  for (const date of weekKeys()) {
    const record = dayLog(date);
    counts.lift += record.lifts.length;
    counts.cardio += record.cardio.length;
    if (record.rest) counts.rest++;
  }
  const short = { month: "short", day: "numeric" };
  $("week-range").textContent =
    `${monday.toLocaleDateString("en-US", short)} – ${addDays(monday, 6).toLocaleDateString("en-US", short)}`;

  const around = 2 * Math.PI * 34;
  $("meters").innerHTML = [["lift", "Lifting"], ["cardio", "Cardio"], ["rest", "Rest"]]
    .map(([key, label]) => {
      const goal = PLAN.targets[key];
      const part = Math.min(counts[key] / goal, 1);
      return `
        <div class="meter" role="img" aria-label="${label}: ${counts[key]} of ${goal}">
          <div class="ring">
            <svg viewBox="0 0 78 78">
              <circle class="track" cx="39" cy="39" r="34"/>
              ${part > 0 ? `<circle class="fill" cx="39" cy="39" r="34" stroke-dasharray="${part * around} ${around}"/>` : ""}
            </svg>
            <strong><span>${counts[key]}<small>/${goal}</small></span></strong>
          </div>
          <div class="ring-wrap-label">${label}</div>
        </div>`;
    })
    .join("");
}

// "Lower A · tap to undo", with the date if it was logged earlier in the week.
const undoText = (name, date) => `${date === todayKey() ? name : shortDate(date)} · tap to undo`;

function renderActions() {
  const day = selectedDay();
  const { cardioDate, restDate } = marks(day.id);
  const name = esc(day.name);
  $("cardio-btn").setAttribute("aria-pressed", Boolean(cardioDate));
  $("cardio-btn").innerHTML = cardioDate
    ? `✓ Cardio done<small>${undoText(name, cardioDate)}</small>` : `Cardio done<small>for ${name}</small>`;
  $("rest-btn").hidden = !day.rest;
  $("rest-btn").setAttribute("aria-pressed", Boolean(restDate));
  $("rest-btn").innerHTML = restDate
    ? `✓ Full rest day<small>${undoText(name, restDate)}</small>` : "Full rest day";
}

// The little ticks under each button name.
function doneText(m) {
  if (m.restDate) return "✓ Rest";
  if (m.lift && m.cardioDate) return "✓ Both";
  if (m.lift) return "✓ Lift";
  return m.cardioDate ? "✓ Cardio" : "";
}

function renderPicker() {
  const day = selectedDay();
  const next = suggestedDay();

  $("day-picker").innerHTML = PLAN.days
    .map((d) => `
      <button type="button" class="day-btn ${d === next ? "suggested" : ""}"
        data-day="${esc(d.id)}" aria-pressed="${d === day}">
        ${esc(d.name)}<small>${doneText(marks(d.id))}</small>
      </button>`)
    .join("");

  $("day-hint").textContent = day.rest
    ? "No lifting here. Log cardio, or mark a full rest day."
    : !next ? "Every button is logged this week."
    : day === next ? `${day.name} is next in order.` : `Suggested next is ${next.name}.`;

  renderActions();
}

function renderPlan() {
  const { exercises, entries } = todayWorkout();
  renderPicker();
  $("exercises").innerHTML = exercises
    .map((ex) => exerciseCard(ex, entries[ex.id] || {}, todayLast(ex.id)))
    .join("");
  renderLiftFooter();
}

function renderLiftFooter() {
  const { day, lift } = todayWorkout();
  const earlier = marks(day.id).liftDate;

  $("lift-status").textContent = day.rest ? ""
    : lift ? "✓ Logged on today's calendar"
    : earlier ? `Done ${shortDate(earlier)}. Anything you enter now logs for today.`
    : "Logs itself once you enter a weight or check one off.";
  $("undo-lift").hidden = !lift;
}

function renderToday() {
  $("sample-note").hidden = !PLAN.isSample;
  renderWeek();
  renderPlan();
}

/* ---------- Taps on the Today screen ---------- */
const pick = (dayId) => { state.picked = { date: todayKey(), day: dayId }; };

$("day-picker").addEventListener("click", (e) => {
  const button = e.target.closest("[data-day]");
  if (!button) return;
  pick(button.dataset.day);
  save();
  renderPlan();
});

// The first weight or check-off logs the workout; clearing everything removes it.
async function logToday(id, changes) {
  if (todayKey() !== shownDate) return render(); // left open past midnight
  const { day, lift, exercises, entries } = todayWorkout();
  entries[id] = { weight: "", done: false, ...entries[id], ...changes };
  const any = hasEntry(entries);
  pick(day.id);
  if (!lift && !any) return;

  const date = todayKey();
  const record = dayLog(date);
  if (record.rest && !(await askFirst(
    "Replace your rest day?", "Today is marked as a full rest day. Logging lifting will remove that.", "Log lifting"))) return renderToday();

  const saved = { slot: day.id, name: lift?.name || day.name, exercises: snapshot(exercises, entries) };
  const lifts = !lift ? [...record.lifts, saved]
    : any ? record.lifts.map((x) => (x.slot === day.id ? saved : x))
    : record.lifts.filter((x) => x.slot !== day.id);
  setDayLog(date, { ...record, rest: any ? null : record.rest, lifts });
  // redraw everything except the boxes, so the keyboard stays open
  renderWeek();
  renderPicker();
  renderLiftFooter();
}

bindExerciseList($("exercises"), () => ({ exercises: todayWorkout().exercises, last: todayLast, update: logToday }));

$("undo-lift").addEventListener("click", async () => {
  const { day, lift } = todayWorkout();
  if (!(await askFirst(`Remove ${lift.name} lifting?`, "This clears what you entered for it today.", "Remove it"))) return;
  const record = dayLog(todayKey());
  pick(day.id);
  setDayLog(todayKey(), { ...record, lifts: record.lifts.filter((x) => x.slot !== day.id) });
  renderToday();
});

$("cardio-btn").addEventListener("click", async () => {
  const day = selectedDay();
  const { cardioDate } = marks(day.id);
  pick(day.id);
  if (cardioDate) {
    if (cardioDate !== todayKey() && !(await askFirst(
      "Remove earlier cardio?", `This was logged on ${longDate(cardioDate)}.`, "Remove it"))) return;
    const record = dayLog(cardioDate);
    setDayLog(cardioDate, { ...record, cardio: record.cardio.filter((x) => x !== day.id) });
  } else {
    const record = dayLog(todayKey());
    if (record.rest && !(await askFirst(
      "Replace your rest day?", "Today is marked as a full rest day. Logging cardio will remove that.", "Log cardio"))) return;
    // cardio already added today on the calendar is the same session, so don't count it twice
    const cardio = [...record.cardio.filter((x) => x !== FROM_CALENDAR), day.id];
    setDayLog(todayKey(), { ...record, rest: null, cardio });
  }
  renderToday();
});

// "lifting and cardio", or "" if neither is logged on that date.
const loggedText = (record) =>
  [record.lifts.length && "lifting", record.cardio.length && "cardio"].filter(Boolean).join(" and ");

$("rest-btn").addEventListener("click", async () => {
  const day = selectedDay();
  const { restDate } = marks(day.id);
  pick(day.id);
  if (restDate) {
    if (restDate !== todayKey() && !(await askFirst(
      "Remove earlier rest day?", `This was logged on ${longDate(restDate)}.`, "Remove it"))) return;
    setDayLog(restDate, { ...dayLog(restDate), rest: null });
  } else {
    const logged = loggedText(dayLog(todayKey()));
    if (logged && !(await askFirst(
      "Make today a rest day?", `This removes the ${logged} you logged today.`, "Replace with rest day"))) return;
    setDayLog(todayKey(), { lifts: [], cardio: [], rest: day.id });
  }
  renderToday();
});

$("theme-btn").addEventListener("click", () => {
  const order = ["auto", "light", "dark"];
  state.theme = order[(order.indexOf(state.theme) + 1) % order.length];
  save();
  renderTheme();
});
