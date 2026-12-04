"use strict";

const STORAGE_KEY = "cosmogenesis-sheet-v1";
const status = document.querySelector("#save-status");
let entries = {};
try {
  entries = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
} catch {
  status.textContent = "Не удалось загрузить сохранённый лист";
}

function save(key, value) {
  entries[key] = value;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    status.textContent = "Сохранено на этом устройстве";
    return true;
  } catch {
    status.textContent = "Не удалось сохранить изменения";
    return false;
  }
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function bind(input, key, initial = "") {
  const checkbox = input.type === "checkbox";
  const property = checkbox ? "checked" : "value";
  input[property] = entries[key] ?? initial;
  input.addEventListener(checkbox ? "change" : "input", () => {
    save(key, input[property]);
    calculate();
  });
  return input;
}

function field(key, label, type = "text") {
  const wrapper = element("label", label, "field");
  const input = element("input");
  input.type = type;
  wrapper.append(bind(input, key));
  return wrapper;
}

function fields(container, group, labels) {
  labels.forEach((label, index) => {
    const [name, type] = Array.isArray(label) ? label : [label, "text"];
    container.append(field(`${group}.${index}`, name, type));
  });
}

function panel(parent, title, description) {
  const container = element("section", "", "panel");
  container.append(element("h2", title));
  if (description) container.append(element("p", description));
  parent.append(container);
  return container;
}

function fieldPanel(parent, key, title, labels, description) {
  const grid = element("div", "", "fields");
  panel(parent, title, description).append(grid);
  fields(grid, key, labels);
}

function note(parent, key, title, description) {
  const input = element("textarea");
  input.setAttribute("aria-label", title);
  panel(parent, title, description).append(bind(input, key));
}

function table(container, columns, className) {
  const wrapper = element("div", "", "table-scroll");
  const grid = element("table", "", className);
  const headings = grid.createTHead().insertRow();
  columns.forEach(label => {
    const header = element("th", label);
    header.scope = "col";
    headings.append(header);
  });
  wrapper.append(grid);
  container.append(wrapper);
  return grid.createTBody();
}

function dataTable(parent, key, title, columns, initialRows = 3, fixedLabels = []) {
  const container = panel(parent, title);
  const body = table(container, columns, "data-table");

  function addRow() {
    const index = body.rows.length;
    const row = body.insertRow();
    columns.forEach((column, position) => {
      const cell = row.insertCell();
      if (position === 0 && fixedLabels.length) {
        cell.textContent = fixedLabels[index];
        return;
      }
      const input = element("input");
      input.setAttribute("aria-label", fixedLabels.length ? `${fixedLabels[index]} — ${column}` : `${column}, строка ${index + 1}`);
      cell.append(bind(input, `${key}.${index}.${position}`));
    });
  }

  const count = fixedLabels.length || Math.max(initialRows, Number(entries[`${key}.rows`]) || 0);
  for (let index = 0; index < count; index += 1) addRow();
  if (fixedLabels.length) return;
  const add = element("button", "+ Добавить строку", "add-row");
  add.type = "button";
  add.setAttribute("aria-label", `${title} — добавить строку`);
  add.addEventListener("click", () => {
    addRow();
    save(`${key}.rows`, body.rows.length);
    body.lastElementChild.querySelector("input").focus();
  });
  container.append(add);
}

const abilityNames = {
  str: ["Сила", "СИЛ"],
  dex: ["Ловкость", "ЛОВ"],
  con: ["Телосложение", "ТЕЛ"],
  int: ["Интеллект", "ИНТ"],
  wis: ["Мудрость", "МДР"],
  cha: ["Харизма", "ХАР"]
};

const skillGroups = [
  [
    ["Атлетика", "str"], ["Акробатика", "dex"], ["Скрытность", "dex"],
    ["Ловкость рук", "dex"], ["Пилотирование", "dex"], ["Выносливость", "con"],
    ["Инженерия", "int"], ["Информатика", "int"], ["Медицина", "int"],
    ["Ксенология", "int"], ["Астронавигация", "int"]
  ],
  [
    ["История", "int"], ["Расследование", "int"], ["Физические науки", "int"],
    ["Внимательность", "wis"], ["Проницательность", "wis"], ["Выживание", "wis"],
    ["Убеждение", "cha"], ["Обман", "cha"], ["Запугивание", "cha"], ["Лидерство", "cha"]
  ]
];

function checkbox(key, accessibleLabel) {
  const input = element("input");
  input.type = "checkbox";
  input.setAttribute("aria-label", accessibleLabel);
  return bind(input, key, false);
}

fields(document.querySelector("#identity-fields"), "identity", [
  "Имя персонажа", "Раса", "Класс", "Специализация", ["Уровень", "number"], ["Опыт", "number"],
  "Происхождение", "Родная планета", "Языки"
]);

const proficiency = bind(document.querySelector("#proficiency"), "proficiency", 2);
const abilityContainer = document.querySelector("#abilities");
const abilities = {};
const skillResults = [];

for (const [key, [name]] of Object.entries(abilityNames)) {
  const card = element("div", "", "ability");
  const scoreLine = element("div", "", "score-line");
  const score = element("input");
  score.type = "number";
  score.step = "1";
  score.setAttribute("aria-label", `${name} — значение`);
  bind(score, `ability.${key}`, 10);
  const modifier = element("output");
  modifier.setAttribute("aria-label", `${name} — модификатор`);
  scoreLine.append(score, modifier);

  const saveLine = element("label", "", "save-line");
  const trained = checkbox(`save.${key}`, `${name} — владение спасброском`);
  const result = element("output");
  result.setAttribute("aria-label", `${name} — бонус спасброска`);
  saveLine.append(trained, element("span", "Спасбросок"), result);
  card.append(element("h3", name), scoreLine, saveLine);
  abilityContainer.append(card);
  abilities[key] = { score, modifier, trained, result };
}

for (const group of skillGroups) {
  const body = table(document.querySelector("#skills"), ["Вл.", "Навык", "Хар.", "Бонус"], "skill-table");
  for (const [name, key] of group) {
    const row = body.insertRow();
    const trained = checkbox(`skill.${name}`, `${name} — владение`);
    row.insertCell().append(trained);
    row.insertCell().textContent = name;
    row.insertCell().append(element("span", abilityNames[key][1], "short"));
    const result = element("output");
    result.setAttribute("aria-label", `${name} — бонус`);
    row.insertCell().append(result);
    skillResults.push({ key, trained, result });
  }
}

function signed(value) {
  return value >= 0 ? `+${value}` : String(value);
}

function calculate() {
  const bonus = Number.isFinite(proficiency.valueAsNumber) ? Math.max(0, Math.trunc(proficiency.valueAsNumber)) : 0;
  const modifiers = {};
  for (const [key, { score, modifier, trained, result }] of Object.entries(abilities)) {
    const value = Number.isFinite(score.valueAsNumber) ? Math.floor((score.valueAsNumber - 10) / 2) : null;
    modifiers[key] = value;
    modifier.value = value === null ? "—" : signed(value);
    result.value = value === null ? "—" : signed(value + (trained.checked ? bonus : 0));
  }
  for (const { key, trained, result } of skillResults) {
    const value = modifiers[key];
    result.value = value === null ? "—" : signed(value + (trained.checked ? bonus : 0));
  }
}

const extras = document.querySelector("#character-extras");
dataTable(extras, "factions", "Репутация и фракции", ["Фракция", "Репутация"]);
note(extras, "talents", "Таланты");

function page(id, title, description) {
  const section = document.getElementById(id);
  const heading = element("div", "", "page-heading");
  heading.append(element("h1", title), element("p", description));
  section.append(heading);
  return section;
}

const combat = page("combat", "Бой и защита", "Здоровье, защитные системы и вооружение.");
fieldPanel(combat, "combat", "Боевые показатели", [
  "Инициатива", "Скорость", "Класс защиты", "Макс. здоровье", "Текущее здоровье", "Временные хиты"
]);
fieldPanel(combat, "armor", "Костюм и защита", ["Костюм", "Поглощение"]);
const death = panel(combat, "Спасброски от смерти");
for (const label of ["Успехи", "Провалы"]) {
  const row = element("div", "", "death-rolls");
  row.append(element("span", label));
  for (let index = 1; index <= 3; index += 1) {
    row.append(checkbox(`death.${label}.${index}`, `${label} — отметка ${index}`));
  }
  death.append(row);
}
fieldPanel(combat, "shields", "Энергетические щиты", [
  "Прочность: тек. / макс.", "Восстановление (ед. за раунд)", "Условие восстановления", "Потребляемая мощность при восстановлении"
]);
dataTable(combat, "weapons", "Вооружение", ["Название", "Тип", "Атака", "Урон", "Дальность", "Заряд", "Свойства"]);
dataTable(combat, "ammo", "Боеприпасы", ["Предмет", "Кол-во"]);
note(combat, "combatFeatures", "Боевые способности");

const systems = page("systems", "Псионика и системы", "Псионика, адаптивность и энергия заполняются вручную.");
fieldPanel(systems, "psionics", "Псионические показатели", [
  "Псионика", "Перегрузка: тек. / предел", "Бонус пси-атаки", "СЛ пси-способностей"
]);
dataTable(systems, "psiFeatures", "Пси-способности", ["Название", "Перегрузка", "Дальность", "СЛ / атака", "Эффект"]);
fieldPanel(systems, "energy", "Адаптивность и энергия", [
  "Адаптивность: занято / макс.", "Энергия: занято / доступно", "Свободная мощность"
]);
dataTable(systems, "implants", "Кибернетические импланты", ["Имплант", "Зона", "Адапт.", "Энергия", "Эффект"]);
dataTable(systems, "power", "Источники питания", ["Источник", "Мощность", "Примечание"]);

const inventory = page("inventory", "Инвентарь", "Предметы, экипировка и полевые припасы.");
dataTable(inventory, "inventory", "Переносимые предметы", ["Предмет", "Кол-во", "Вес", "Свойства / примечание"], 5);
fieldPanel(inventory, "equipment", "Экипировка и грузоподъёмность", [
  "Шлем", "Костюм", "Артефакт", "Дрон", "Текущий вес", "Макс. вес"
]);
fieldPanel(inventory, "credits", "Кредиты", [["Кредиты", "number"]]);
dataTable(inventory, "resources", "Ресурсы", ["Ресурс / припас", "Кол-во"], 0, ["Вода", "Пайки", "Медикаменты", "Топливо", "Энергоячейки"]);
fieldPanel(inventory, "lifeSupport", "Жизнеобеспечение", [
  "Радиация", "Кислород", "Температура", "Герметичность", "Радиационная защита", "Термозащита"
]);

const bio = page("bio", "Биография", "Прошлое, личность и связи персонажа.");
note(bio, "biography", "История жизни");
note(bio, "personality", "Характер");
note(bio, "fears", "Страхи и слабости");
note(bio, "contacts", "Связи и контакты");

const portrait = document.querySelector("#portrait-image");
const placeholder = document.querySelector("#portrait-placeholder");
const fileInput = document.querySelector("#portrait-file");
const removePortrait = document.querySelector("#remove-portrait");
let portraitRequest = 0;

function showPortrait(source) {
  if (source) portrait.src = source;
  else portrait.removeAttribute("src");
  portrait.hidden = !source;
  placeholder.hidden = Boolean(source);
  removePortrait.hidden = !source;
}

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  fileInput.value = "";
  if (!file) return;
  const request = ++portraitRequest;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      if (request !== portraitRequest) return;
      const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
      const canvas = element("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const source = canvas.toDataURL("image/webp", .85);
      if (save("portrait", source)) showPortrait(source);
      else entries.portrait = portrait.getAttribute("src") || "";
    } finally {
      bitmap.close();
    }
  } catch {
    if (request === portraitRequest) status.textContent = "Не удалось открыть изображение";
  }
});

removePortrait.addEventListener("click", () => {
  portraitRequest += 1;
  save("portrait", "");
  showPortrait("");
  fileInput.focus();
});

const pages = [...document.querySelectorAll(".page")];
const navLinks = [...document.querySelectorAll("nav a")];
function showPage() {
  const requested = location.hash.slice(1);
  const active = pages.some(section => section.id === requested) ? requested : "character";
  pages.forEach(section => { section.hidden = section.id !== active; });
  navLinks.forEach(link => {
    if (link.hash === `#${active}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
}

window.addEventListener("hashchange", showPage);
document.querySelector("#print").addEventListener("click", () => window.print());
showPortrait(entries.portrait);
calculate();
showPage();
