"use strict";

const presets = [
  { id: "chat", context: "life", name: "Переписка в мессенджерах", color: "#f6c57d", tilt: -2.1, tip: "Можно ли объединить необязательные ответы в несколько удобных промежутков дня?" },
  { id: "shopping", context: "life", name: "Списки покупок", color: "#d3e5bd", tilt: 1.6, tip: "Попробуй постоянный список покупок, который достаточно дополнять." },
  { id: "plan", context: "life", name: "Планирование дел", color: "#b1dcea", tilt: -1.4, tip: "Проверь, какие дела можно записывать в общий список или повторять по расписанию." },
  { id: "photos", context: "life", name: "Поиск фотографий", color: "#e7c1bc", tilt: 2.1, tip: "Попробуй распределять важные фотографии по понятным альбомам." },
  { id: "family", context: "life", name: "Семейное расписание", color: "#b8cbdc", tilt: -1.8, tip: "Общий календарь может помочь сократить повторные уточнения." },
  { id: "documents", context: "life", name: "Домашние документы", color: "#f0d8ab", tilt: 1.3, tip: "Подумай о едином месте хранения и понятных названиях документов." },
  { id: "clients", context: "business", name: "Ответы клиентам", color: "#f3a98a", tilt: -1.9, tip: "Для типовых вопросов можно подготовить шаблоны, сохранив личные ответы там, где они нужны." },
  { id: "meetings", context: "business", name: "Согласование встреч", color: "#c5d8c4", tilt: 1.9, tip: "Можно ли заранее обозначить доступные интервалы в календаре?" },
  { id: "posts", context: "business", name: "Подготовка публикаций", color: "#d6d3eb", tilt: -1.2, tip: "Попробуй объединить сбор материалов и подготовку похожих публикаций." },
  { id: "data", context: "business", name: "Перенос данных", color: "#b5d3dd", tilt: 1.5, tip: "Проверь, где информация уже доступна и можно ли сократить ручное повторение." },
  { id: "orders", context: "business", name: "Проверка заказов", color: "#efcf9a", tilt: -1.4, tip: "Можно ли проверять заказы за один подход и выделить только исключения?" },
  { id: "invoices", context: "business", name: "Счета и документы", color: "#c2cddb", tilt: 1.7, tip: "Подумай, какие реквизиты и повторяющиеся шаблоны можно сохранить заранее." }
];

const contexts = {
  life: { label: "Повседневность", title: "Повседневные дела", note: "Дела дома и в личной жизни." },
  business: { label: "Малый бизнес", title: "Дела малого бизнеса", note: "Повторяющиеся рабочие задачи." }
};
const periods = { week: 52, month: 12, year: 1 };
const annualFactors = { day: 365, ...periods };
const periodLabels = { week: "За неделю", month: "За месяц", year: "За год" };
const numberFormat = new Intl.NumberFormat("ru-RU");
const compactFormat = new Intl.NumberFormat("ru-RU", { notation: "compact", maximumFractionDigits: 1 });
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
const tasks = [];
let selectedPeriod = "week";
let activeContext = "life";
let customId = 0;
let contextAnimation = null;

const pool = document.querySelector("#task-pool");
const selectedTasks = document.querySelector("#selected-tasks");
const customInput = document.querySelector("#custom-name");
const exampleButton = document.querySelector("#example-button");
const resetButton = document.querySelector("#reset");
const periodButtons = document.querySelectorAll("[data-period]");
const contextButtons = document.querySelectorAll("[data-context]");
const routeLinks = document.querySelectorAll(".story-route a");
const dialScene = document.querySelector("#dial-scene");
const dialCounter = document.querySelector("#dial-day-count");
const hourTrack = document.querySelector("#hour-track");
const dayStack = document.querySelector("#day-stack");
const ranking = document.querySelector("#ranking-list");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatDuration(minutes) {
  if (minutes > 0 && minutes < 0.5) return "< 1 мин";
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return [hours ? numberFormat.format(hours) + " ч" : "", rest || !hours ? rest + " мин" : ""].filter(Boolean).join(" ");
}

function createInput(label, task, key, placeholder) {
  const wrapper = element("label", "", label);
  const input = element("input");
  input.type = "number";
  input.min = "0";
  input.step = "any";
  input.inputMode = "decimal";
  input.placeholder = placeholder;
  input.setAttribute("aria-label", label + " — " + task.name);
  input.addEventListener("input", () => {
    task[key] = input.value;
    task[key + "Invalid"] = !input.validity.valid;
    input.setAttribute("aria-invalid", String(task[key + "Invalid"]));
    updateSummary();
  });
  wrapper.append(input);
  return { wrapper, input };
}

function createTask(data) {
  const task = { ...data, selected: false, frequency: "", duration: "", unit: "week" };
  task.card = element("article", "task-card");
  task.card.dataset.task = task.id;
  task.card.style.setProperty("--chip", task.color);
  task.card.style.setProperty("--tilt", task.tilt + "deg");
  task.button = element("button", "task-toggle");
  task.button.type = "button";
  task.button.setAttribute("aria-pressed", "false");
  task.button.setAttribute("aria-label", "Добавить дело: " + task.name);
  const icon = element("span", "task-icon", "+");
  icon.setAttribute("aria-hidden", "true");
  const nameBox = element("span", "task-name-box");
  nameBox.append(element("span", "task-name", task.name), element("span", "task-context",
    task.custom ? "Своё дело" : contexts[task.context].label));
  task.button.append(nameBox, icon);
  task.icon = icon;
  task.fields = element("div", "task-fields");
  task.fields.hidden = true;
  const grid = element("div", "field-grid");
  const frequency = createInput("Раз", task, "frequency", "5");
  const duration = createInput("Минут за раз", task, "duration", "15");
  task.frequencyInput = frequency.input;
  task.durationInput = duration.input;

  const unitLabel = element("label", "", "Период");
  task.unitInput = element("select");
  task.unitInput.setAttribute("aria-label", "Период — " + task.name);
  for (const [value, text] of [["day", "В день"], ["week", "В неделю"], ["month", "В месяц"]]) {
    const option = element("option", "", text);
    option.value = value;
    task.unitInput.append(option);
  }
  task.unitInput.value = task.unit;
  task.unitInput.addEventListener("change", () => {
    task.unit = task.unitInput.value;
    updateSummary();
  });
  unitLabel.append(task.unitInput);
  grid.append(frequency.wrapper, unitLabel, duration.wrapper);
  task.subtotal = element("p", "task-subtotal", "Укажи частоту и длительность.");
  task.fields.append(grid, task.subtotal);
  task.card.append(task.button, task.fields);
  task.button.addEventListener("click", () => toggleTask(task));
  tasks.push(task);
  pool.append(task.card);
  return task;
}

function captureCards() {
  if (reducedMotion.matches) return new Map();
  const positions = new Map();
  for (const task of tasks) {
    if (!task.card.hidden) positions.set(task, task.card.getBoundingClientRect());
    if (task.animation) task.animation.cancel();
  }
  return positions;
}

function animateCards(before) {
  if (reducedMotion.matches || !Element.prototype.animate) return;
  for (const task of tasks) {
    const oldRect = before.get(task);
    if (!oldRect || task.card.hidden) continue;
    const rect = task.card.getBoundingClientRect();
    if (!rect.width || !rect.height || !oldRect.width || !oldRect.height) continue;
    const dx = oldRect.left - rect.left;
    const dy = oldRect.top - rect.top;
    const scaleX = oldRect.width / rect.width;
    const scaleY = oldRect.height / rect.height;
    if (Math.abs(dx) + Math.abs(dy) < 2 && Math.abs(scaleY - 1) < 0.02) continue;
    const finalTransform = getComputedStyle(task.card).transform;
    task.animation = task.card.animate([
      { transform: "translate(" + dx + "px," + dy + "px) scale(" + scaleX + "," + scaleY + ")", transformOrigin: "top left" },
      { transform: finalTransform === "none" ? "translate(0,0)" : finalTransform, transformOrigin: "top left" }
    ], { duration: 550, easing: "cubic-bezier(.18,.85,.25,1.05)" });
  }
}

function setSelected(task, active) {
  task.selected = active;
  task.fields.hidden = !active;
  task.card.classList.toggle("is-selected", active);
  task.button.setAttribute("aria-pressed", String(active));
  task.button.setAttribute("aria-label", (active ? "Убрать дело: " : "Добавить дело: ") + task.name);
  task.icon.textContent = active ? "×" : "+";

  if (active) {
    task.card.hidden = false;
    selectedTasks.append(task.card);
  } else if (task.custom) {
    task.card.remove();
    tasks.splice(tasks.indexOf(task), 1);
  } else {
    const next = tasks.slice(tasks.indexOf(task) + 1).find(item => !item.selected && item.card.parentNode === pool);
    pool.insertBefore(task.card, next ? next.card : null);
  }
}

function toggleTask(task) {
  const before = captureCards();
  const hadFocus = document.activeElement === task.button;
  setSelected(task, !task.selected);
  updateBoard();
  updateSummary();
  animateCards(before);
  if (hadFocus) {
    const nextFocus = !task.card.isConnected ? customInput :
      task.card.hidden ? document.querySelector("[data-context=" + activeContext + "]") : task.button;
    nextFocus.focus({ preventScroll: true });
  }
}

function updateBoard() {
  const selected = tasks.filter(task => task.selected);
  const remaining = tasks.filter(task => !task.selected && task.context === activeContext).length;
  for (const task of tasks) task.card.hidden = !task.selected && task.context !== activeContext;
  for (const button of contextButtons) button.setAttribute("aria-pressed", String(button.dataset.context === activeContext));
  document.querySelector("#pool-title").textContent = contexts[activeContext].title;
  document.querySelector("#context-note").textContent = contexts[activeContext].note + " Выбранные карточки остаются в списке при смене контекста.";
  document.querySelector("#pool-count").textContent = remaining;
  document.querySelector("#selected-count").textContent = selected.length;
  document.querySelector("#pool-empty").hidden = remaining > 0;
  document.querySelector("#selected-empty").hidden = selected.length > 0;
  exampleButton.disabled = selected.length > 0;
  exampleButton.title = selected.length > 0 ? "Очисти список, чтобы посмотреть пример" : "";
  if (!selected.length) exampleButton.textContent = "Посмотреть на примере";
  resetButton.disabled = selected.length === 0 && !tasks.some(task => task.frequency || task.duration);
  routeLinks[0].classList.toggle("is-reached", selected.length > 0);
}

function selectContext(context) {
  if (context === activeContext || !contexts[context]) return;
  const before = captureCards();
  activeContext = context;
  updateBoard();
  animateCards(before);
  if (contextAnimation) contextAnimation.cancel();
  if (!reducedMotion.matches && pool.animate) {
    contextAnimation = pool.animate([
      { opacity: 0.65, transform: "translateY(5px)" },
      { opacity: 1, transform: "translateY(0)" }
    ], { duration: 250, easing: "ease-out" });
  }
}
for (const button of contextButtons) button.addEventListener("click", () => selectContext(button.dataset.context));

function getAnnualMinutes(task) {
  if (task.frequency === "" || task.duration === "" || task.frequencyInvalid || task.durationInvalid) return null;
  const frequency = Number(task.frequency);
  const duration = Number(task.duration);
  const amount = frequency * duration * annualFactors[task.unit];
  if (!Number.isFinite(amount) || !Number.isFinite(frequency) || !Number.isFinite(duration) ||
    frequency < 0 || duration < 0 || amount > Number.MAX_SAFE_INTEGER) return null;
  return amount;
}

function updateTaskSubtotal(task, annual) {
  task.subtotal.replaceChildren();
  if (annual === null) {
    const invalid = task.frequencyInvalid || task.durationInvalid ||
      (task.frequency !== "" && task.duration !== "");
    task.subtotal.textContent = invalid ? "Проверь числовые значения (от 0)." : "Укажи частоту и длительность.";
    return;
  }
  const value = element("strong", "", formatDuration(annual / periods[selectedPeriod]));
  task.subtotal.append(periodLabels[selectedPeriod] + ": ", value);
}

const tickContainer = document.querySelector("#dial-ticks");
for (let i = 0; i < 48; i++) {
  const tick = element("span", i % 4 === 0 ? "dial-tick major" : "dial-tick");
  tick.style.setProperty("--tick", (i * 7.5) + "deg");
  tickContainer.append(tick);
}
for (let i = 0; i < 24; i++) hourTrack.append(element("span", "hour-cell"));

let dialAngle = 0;
let desiredAngle = 0;
let tiltX = 0;
let tiltY = 0;
let targetX = 0;
let targetY = 0;
let animationFrame = 0;

function animateDial() {
  const ease = reducedMotion.matches ? 1 : 0.12;
  dialAngle += (desiredAngle - dialAngle) * ease;
  tiltX += (targetX - tiltX) * ease;
  tiltY += (targetY - tiltY) * ease;
  const settled = Math.abs(desiredAngle - dialAngle) < 0.06 &&
    Math.abs(targetX - tiltX) < 0.03 && Math.abs(targetY - tiltY) < 0.03;
  if (settled) {
    dialAngle = desiredAngle;
    tiltX = targetX;
    tiltY = targetY;
  }
  dialScene.style.setProperty("--dial-angle", dialAngle + "deg");
  dialScene.style.setProperty("--rx", tiltX + "deg");
  dialScene.style.setProperty("--ry", tiltY + "deg");
  dialScene.style.setProperty("--shadow-x", (-tiltY * 1.2) + "px");
  dialScene.style.setProperty("--shadow-y", (tiltX * 1.2) + "px");
  animationFrame = settled ? 0 : requestAnimationFrame(animateDial);
}

function requestDialFrame() {
  if (!animationFrame) animationFrame = requestAnimationFrame(animateDial);
}

dialScene.addEventListener("pointermove", event => {
  if (!finePointer.matches || reducedMotion.matches || event.pointerType !== "mouse") return;
  const bounds = dialScene.getBoundingClientRect();
  targetX = (0.5 - (event.clientY - bounds.top) / bounds.height) * 13;
  targetY = ((event.clientX - bounds.left) / bounds.width - 0.5) * 13;
  requestDialFrame();
});
dialScene.addEventListener("pointerleave", () => {
  targetX = 0;
  targetY = 0;
  requestDialFrame();
});
reducedMotion.addEventListener("change", () => {
  targetX = 0;
  targetY = 0;
  if (reducedMotion.matches) {
    if (contextAnimation) contextAnimation.cancel();
    for (const task of tasks) {
      if (task.animation) task.animation.cancel();
    }
  }
  requestDialFrame();
});

function updateDial(minutes) {
  const rounded = Math.round(minutes);
  const days = Math.floor(rounded / 1440);
  const remainder = rounded % 1440;
  desiredAngle = remainder / 1440 * 360;
  dialCounter.textContent = days > 9999 ? compactFormat.format(days) : numberFormat.format(days);
  dialCounter.classList.toggle("compact", days > 9999);
  requestDialFrame();
}

function renderDuration(minutes) {
  const rounded = Math.round(minutes);
  const days = Math.floor(rounded / 1440);
  const remainder = rounded % 1440;
  const group = Math.max(1, Math.ceil(days / 36));
  document.querySelector("#full-days-label").textContent = "Полных суток: " + numberFormat.format(days);
  document.querySelector("#day-unit").textContent = group === 1 ? "1 блок = 24 часа" : "1 блок = " + numberFormat.format(group) + " суток";
  dayStack.replaceChildren();
  dayStack.setAttribute("aria-label", "Полных суток: " + numberFormat.format(days));
  if (!days) {
    dayStack.append(element("span", "day-stack-empty", "Пока меньше одних полных суток."));
  } else {
    for (let i = 0; i < Math.ceil(days / group); i++) {
      const tile = element("span", "day-block filled");
      const fill = Math.min(1, (days - i * group) / group);
      tile.style.setProperty("--fill", (fill * 100) + "%");
      dayStack.append(tile);
    }
  }
  document.querySelector("#remainder-label").textContent = formatDuration(remainder);
  hourTrack.setAttribute("aria-label", "Остаток: " + formatDuration(remainder) + " из 24 часов");
  Array.from(hourTrack.children).forEach((cell, index) => {
    const fill = Math.max(0, Math.min(1, (remainder - index * 60) / 60));
    cell.style.setProperty("--fill", (fill * 100) + "%");
  });
}

function renderRanking(items, total) {
  ranking.replaceChildren();
  const empty = document.querySelector("#ranking-empty");
  const top = document.querySelector("#top-task");
  const reflection = document.querySelector("#reflection-context");
  empty.hidden = items.length > 0;
  top.hidden = total <= 0;
  top.replaceChildren();

  for (const item of items) {
    const line = element("li", "ranking-item");
    const row = element("div", "ranking-row");
    const swatch = element("i");
    swatch.style.background = item.task.color;
    swatch.setAttribute("aria-hidden", "true");
    row.append(swatch, element("span", "", item.task.name), element("strong", "", formatDuration(item.minutes)));
    const bar = element("span", "ranking-bar");
    bar.setAttribute("aria-hidden", "true");
    const fill = element("i");
    fill.style.setProperty("--share", (total ? item.minutes / total * 100 : 0) + "%");
    bar.append(fill);
    line.append(row, bar);
    ranking.append(line);
  }
  if (total > 0) {
    const first = items[0];
    const share = Math.round(first.minutes / total * 100);
    top.append(element("strong", "", first.task.name), " — " + share + "% выбранного времени. " +
      (first.task.tip || "Подумай, какие шаги этого дела можно упростить или объединить."));
    reflection.textContent = "В твоём расчёте больше всего времени занимает «" + first.task.name + "». Попробуй рассмотреть это дело с трёх сторон.";
  } else {
    reflection.textContent = "Когда появятся оценки, начни с дела, которое занимает больше всего времени.";
  }
}

function updateSummary() {
  const selected = tasks.filter(task => task.selected);
  const entries = [];
  for (const task of selected) {
    const annual = getAnnualMinutes(task);
    updateTaskSubtotal(task, annual);
    if (annual !== null) entries.push({ task, annual });
  }
  const annualTotal = entries.reduce((sum, item) => sum + item.annual, 0);
  const valid = Number.isFinite(annualTotal) && annualTotal <= Number.MAX_SAFE_INTEGER;
  const total = valid ? annualTotal / periods[selectedPeriod] : 0;
  const items = valid ? entries.map(item => ({ task: item.task, minutes: item.annual / periods[selectedPeriod] }))
    .sort((a, b) => b.minutes - a.minutes) : [];
  const duration = valid ? formatDuration(total) : "Слишком много";
  const periodName = periodLabels[selectedPeriod];

  for (const period of Object.keys(periods)) {
    document.querySelector("#" + period + "-total").textContent = valid ? formatDuration(annualTotal / periods[period]) : "—";
  }
  for (const id of ["meter-total", "duration-total"]) document.querySelector("#" + id).textContent = duration;
  for (const id of ["meter-caption", "visual-period", "ranking-period"]) document.querySelector("#" + id).textContent = periodName;
  document.querySelector("#mobile-meter-text").textContent = periodName + ": " + duration;
  document.querySelector("#selected-status").textContent = !selected.length ? "Пока нет выбранных дел" :
    "В расчёте " + entries.length + " из " + selected.length + " выбранных дел.";
  document.querySelector("#meter-note").textContent = !selected.length ? "Выбери дело и укажи частоту и длительность, чтобы запустить счётчик." :
    !valid ? "Сумма слишком велика для точного подсчёта. Проверь значения." :
    entries.length < selected.length ? "Учтено " + entries.length + " из " + selected.length + " дел. Заполни оставшиеся поля." :
    "Учтены все выбранные дела.";
  updateDial(total);
  renderDuration(total);
  renderRanking(items, total);
  routeLinks[1].classList.toggle("is-reached", total > 0);
  if (total <= 0) routeLinks[2].classList.remove("is-reached");
  updateInstrumentPosition();
}

function selectPeriod(period) {
  selectedPeriod = period;
  for (const button of periodButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.period === period));
  }
  updateSummary();
}

for (const button of periodButtons) button.addEventListener("click", () => selectPeriod(button.dataset.period));

document.querySelector("#custom-form").addEventListener("submit", event => {
  event.preventDefault();
  const name = customInput.value.trim().replace(/\s+/g, " ");
  if (!name) {
    customInput.setCustomValidity("Введите название дела.");
    customInput.reportValidity();
    return;
  }
  const duplicate = tasks.find(task => task.name.toLocaleLowerCase("ru") === name.toLocaleLowerCase("ru"));
  if (duplicate) {
    customInput.setCustomValidity(duplicate.selected ? "Такое дело уже в твоём списке." :
      "Такое дело уже есть в контексте «" + contexts[duplicate.context].label + "». Выбери эту карточку.");
    customInput.reportValidity();
    return;
  }
  const before = captureCards();
  const task = createTask({ id: "custom-" + ++customId, context: activeContext, name, color: "#c9dce9", tilt: 0, custom: true });
  setSelected(task, true);
  customInput.value = "";
  updateBoard();
  updateSummary();
  animateCards(before);
  task.frequencyInput.focus({ preventScroll: window.innerWidth > 800 });
});
customInput.addEventListener("input", () => customInput.setCustomValidity(""));

exampleButton.addEventListener("click", () => {
  if (tasks.some(task => task.selected)) return;
  const before = captureCards();
  const examples = [["chat", "5", "15"], ["photos", "3", "10"], ["clients", "5", "20"]];
  for (const [id, frequency, duration] of examples) {
    const task = tasks.find(item => item.id === id);
    task.frequency = task.frequencyInput.value = frequency;
    task.duration = task.durationInput.value = duration;
    task.unit = task.unitInput.value = "week";
    task.frequencyInvalid = task.durationInvalid = false;
    task.frequencyInput.setAttribute("aria-invalid", "false");
    task.durationInput.setAttribute("aria-invalid", "false");
    setSelected(task, true);
  }
  updateBoard();
  exampleButton.textContent = "Пример заполнен";
  updateSummary();
  animateCards(before);
  document.querySelector("#day").scrollIntoView({ behavior: reducedMotion.matches ? "instant" : "smooth" });
});

resetButton.addEventListener("click", () => {
  const before = captureCards();
  for (const task of [...tasks]) {
    if (task.selected) setSelected(task, false);
    if (task.custom) continue;
    task.frequency = task.frequencyInput.value = "";
    task.duration = task.durationInput.value = "";
    task.unit = task.unitInput.value = "week";
    task.frequencyInvalid = task.durationInvalid = false;
    task.frequencyInput.setAttribute("aria-invalid", "false");
    task.durationInput.setAttribute("aria-invalid", "false");
  }
  selectPeriod("week");
  updateBoard();
  animateCards(before);
  tasks.find(task => task.context === activeContext).button.focus({ preventScroll: true });
});

const mobileMeter = document.querySelector("#mobile-meter");
const instrument = document.querySelector(".instrument");
const workbench = document.querySelector("#day");
function updateMobileMeter() {
  const compactNeeded = window.innerWidth <= 800 || instrument.classList.contains("is-tall");
  mobileMeter.hidden = !compactNeeded ||
    instrument.getBoundingClientRect().bottom >= 0 ||
    workbench.getBoundingClientRect().bottom <= 40;
}
function updateInstrumentPosition() {
  const tooTall = window.innerWidth > 800 && instrument.getBoundingClientRect().height + 18 > window.innerHeight;
  instrument.classList.toggle("is-tall", tooTall);
  updateMobileMeter();
}
if ("ResizeObserver" in window) {
  new ResizeObserver(updateInstrumentPosition).observe(instrument);
}
window.addEventListener("scroll", updateMobileMeter, { passive: true });
window.addEventListener("resize", () => {
  if (contextAnimation) contextAnimation.cancel();
  for (const task of tasks) {
    if (task.animation) {
      task.animation.cancel();
      task.animation = null;
    }
  }
  updateInstrumentPosition();
});

presets.forEach(createTask);
updateBoard();
selectPeriod("week");

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (!reducedMotion.matches) entry.target.classList.add("reveal-in");
      if (entry.target.closest("#reflection") && document.querySelector("#top-task").hidden === false) {
        routeLinks[2].classList.add("is-reached");
      }
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.12 });
  for (const target of document.querySelectorAll("[data-reveal]")) observer.observe(target);
}
