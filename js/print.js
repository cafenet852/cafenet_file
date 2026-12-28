// کادر «تنظیمات چاپ»؛ همهٔ گزینه‌ها از js/config.js (بخش printOptions) ساخته می‌شود

const faNumber = value => Number(value).toLocaleString("fa-IR");

// ساخت عنصر DOM بدون innerHTML
function el(tag, attrs = {}, ...children) {

  const element = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs)) {

    if (value === false || value === null || value === undefined) continue;

    if (key === "class") {
      element.className = value;
    } else if (value === true) {
      element.setAttribute(key, "");
    } else {
      element.setAttribute(key, value);
    }

  }

  children.flat().forEach(child => {
    if (child !== null && child !== undefined && child !== false) {
      element.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
  });

  return element;

}

export function initPrintOptions(config) {

  const card = document.querySelector("#printCard");

  const disabledApi = {
    getValues: () => null,
    validate: () => "",
    reveal: () => {},
    setDisabled: () => {}
  };

  if (!config || !config.enabled) {

    card.hidden = true;

    return disabledApi;

  }

  card.hidden = false;

  document.querySelector("#printTitle").textContent = config.title || "";
  document.querySelector("#printSubtitle").textContent = config.subtitle || "";

  const container = document.querySelector("#printOptions");
  const summary = document.querySelector("#printSummary");
  const inlineSummary = document.querySelector("#printSummaryInline");

  const toggle = document.querySelector("#printToggle");
  const body = document.querySelector("#printBody");

  // ---------- گروه‌های انتخابی (چیپ یا فهرست) ----------
  const groups = config.groups || [];

  const buildGroup = group => {

    const isList = group.type === "list";

    const items = group.options.flatMap(option => {

      const id = `print-${group.id}-${option.value}`;

      const input = el("input", {
        class: "opt-input visually-hidden",
        type: "radio",
        name: `print-${group.id}`,
        id,
        value: option.value
      });

      input.checked = option.value === group.default;

      const label = isList
        ? el("label", { class: "opt-list", for: id },
            el("span", { class: "opt-dot", "aria-hidden": "true" }),
            el("span", { class: "opt-text" }, option.label))
        : el("label", { class: "opt-chip", for: id }, option.label);

      return [input, label];

    });

    return el("fieldset", { class: "opt-group" },
      el("legend", {}, group.label),
      el("div", { class: isList ? "opt-column" : "opt-row" }, items));

  };

  // گروه‌های «pair» که پشت‌سرهم هستند، در یک ردیف دوستونه قرار می‌گیرند
  for (let i = 0; i < groups.length; i++) {

    if (groups[i].pair && groups[i + 1] && groups[i + 1].pair) {

      container.append(
        el("div", { class: "opt-pair" }, buildGroup(groups[i]), buildGroup(groups[i + 1]))
      );

      i++;

    } else {

      container.append(buildGroup(groups[i]));

    }

  }

  // ---------- تعداد نسخه ----------
  let copiesInput = null;

  if (config.copies) {

    const { label, min, max } = config.copies;

    copiesInput = el("input", {
      id: "printCopies",
      class: "copies-input",
      type: "number",
      inputmode: "numeric",
      min: String(min),
      max: String(max),
      value: String(config.copies.default)
    });

    const step = delta => {

      const current = Number(copiesInput.value) || min;

      copiesInput.value = String(Math.min(max, Math.max(min, current + delta)));

      copiesInput.dispatchEvent(new Event("input", { bubbles: true }));

    };

    const minus = el("button", { class: "step-btn", type: "button", "aria-label": "کم کردن" }, "−");
    const plus = el("button", { class: "step-btn", type: "button", "aria-label": "اضافه کردن" }, "+");

    minus.addEventListener("click", () => step(-1));
    plus.addEventListener("click", () => step(1));

    container.append(
      el("div", { class: "opt-group" },
        el("label", { class: "opt-legend", for: "printCopies" }, label),
        el("div", { class: "stepper" }, minus, copiesInput, plus))
    );

  }

  // ---------- توضیحات ----------
  let notesInput = null;

  if (config.notes) {

    notesInput = el("textarea", {
      id: "printNotes",
      class: "notes-input",
      rows: "3",
      maxlength: String(config.notes.maxLength),
      placeholder: config.notes.placeholder || ""
    });

    container.append(
      el("div", { class: "opt-group" },
        el("label", { class: "opt-legend", for: "printNotes" }, config.notes.label),
        notesInput)
    );

  }

  // ---------- خواندن مقدارها ----------
  const readCopies = () => {

    if (!copiesInput) return null;

    const { min, max } = config.copies;

    const value = Math.floor(Number(copiesInput.value));

    return Number.isFinite(value) && value >= min && value <= max ? value : null;

  };

  function getValues() {

    const values = {};
    const labels = {};

    groups.forEach(group => {

      const checked = container.querySelector(`input[name="print-${group.id}"]:checked`);

      const option = group.options.find(item => checked && item.value === checked.value);

      values[group.id] = option ? option.value : null;
      labels[group.id] = option ? option.label : null;

    });

    if (copiesInput) values.copies = readCopies();

    if (notesInput) values.notes = notesInput.value.trim().slice(0, config.notes.maxLength);

    return { ...values, labels };

  }

  function validate() {

    const missing = groups.find(group =>
      !container.querySelector(`input[name="print-${group.id}"]:checked`)
    );

    if (missing) return `لطفاً «${missing.label}» را انتخاب کنید.`;

    if (copiesInput && readCopies() === null) {
      return `تعداد نسخه باید بین ${faNumber(config.copies.min)} و ${faNumber(config.copies.max)} باشد.`;
    }

    return "";

  }

  function renderSummary() {

    const values = getValues();

    const parts = groups.map(group => values.labels[group.id]).filter(Boolean);

    if (copiesInput && values.copies) parts.push(`${faNumber(values.copies)} نسخه`);

    const text = parts.join(" · ");

    summary.textContent = text ? "خلاصه: " + text : "";

    inlineSummary.textContent = text;

  }

  container.addEventListener("change", renderSummary);
  container.addEventListener("input", renderSummary);

  renderSummary();

  // ---------- باز و بسته شدن کادر ----------
  function setOpen(open) {

    card.classList.toggle("is-collapsed", !open);

    toggle.setAttribute("aria-expanded", String(open));

    // وقتی بسته است، فوکوس صفحه‌کلید و صفحه‌خوان وارد گزینه‌ها نمی‌شود
    body.inert = !open;

  }

  setOpen(config.defaultOpen !== false);

  toggle.addEventListener("click", () => {
    setOpen(card.classList.contains("is-collapsed"));
  });

  // انیمیشن انتخاب فقط بعد از اولین نمایش فعال می‌شود (گزینه‌های پیش‌فرض بی‌صدا باشند)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => container.classList.add("is-ready"));
  });

  return {

    getValues,

    validate,

    // اگر کادر بسته باشد و خطایی در آن باشد، باز می‌شود
    reveal() {
      if (card.classList.contains("is-collapsed")) setOpen(true);
    },

    // هنگام ارسال، گزینه‌ها قفل می‌شوند
    setDisabled(value) {
      card.classList.toggle("is-locked", value);
      container.querySelectorAll("input, textarea, button").forEach(item => {
        item.disabled = value;
      });
    }

  };

}
