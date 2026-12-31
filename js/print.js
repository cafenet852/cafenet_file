// کادر «تنظیمات چاپ» برای هر پوشه؛ گزینه‌ها از js/config.js (بخش printOptions) ساخته می‌شود
import { el, makeFold } from "./ui.js";

const faInt = value => Number(value).toLocaleString("fa-IR");

// تبدیل ارقام فارسی و عربی به لاتین (برای خواندن عددی که کاربر تایپ کرده)
const toLatinDigits = text =>
  String(text)
    .replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    .replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit));

/*
  uid: شناسهٔ یکتا برای هر پوشه (تا نام و شناسهٔ گزینه‌ها تکراری نشود)
  onChange: هر بار که کاربر چیزی را عوض کرد صدا زده می‌شود
  خروجی: { element, getValues, getSummary, validate, setValues, reveal, setDisabled }
  اگر کادر چاپ در تنظیمات غیرفعال باشد، null برمی‌گردد.
*/
export function createPrintOptions(config, uid, onChange = () => {}) {

  if (!config || !config.enabled) return null;

  const groups = config.groups || [];

  const options = el("div", { class: "print-options" });

  // ---------- گروه‌های انتخابی (چیپ یا فهرست) ----------
  const buildGroup = group => {

    const isList = group.type === "list";

    const items = group.options.flatMap(option => {

      const id = `print-${uid}-${group.id}-${option.value}`;

      const input = el("input", {
        class: "opt-input visually-hidden",
        type: "radio",
        name: `print-${uid}-${group.id}`,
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

      options.append(
        el("div", { class: "opt-pair" }, buildGroup(groups[i]), buildGroup(groups[i + 1]))
      );

      i++;

    } else {

      options.append(buildGroup(groups[i]));

    }

  }

  // ---------- تعداد نسخه (با ارقام فارسی) ----------
  let copiesInput = null;

  const parseCopies = () =>
    Number(toLatinDigits(copiesInput.value).replace(/\D/g, ""));

  if (config.copies) {

    const { label, min, max } = config.copies;

    copiesInput = el("input", {
      id: `print-${uid}-copies`,
      class: "copies-input",
      type: "text",
      inputmode: "numeric",
      autocomplete: "off",
      maxlength: "3",
      value: faInt(config.copies.default)
    });

    const step = delta => {

      const current = parseCopies() || min;

      copiesInput.value = faInt(Math.min(max, Math.max(min, current + delta)));

      copiesInput.dispatchEvent(new Event("input", { bubbles: true }));

    };

    // با رفتن به کادر، کل عدد انتخاب می‌شود تا تایپ جدید جایگزین آن شود
    copiesInput.addEventListener("focus", () => copiesInput.select());

    // بعد از تایپ، عدد با ارقام فارسی نشان داده می‌شود
    copiesInput.addEventListener("blur", () => {

      const value = parseCopies();

      if (value) copiesInput.value = faInt(value);

    });

    const minus = el("button", { class: "step-btn", type: "button", "aria-label": "کم کردن" }, "−");
    const plus = el("button", { class: "step-btn", type: "button", "aria-label": "اضافه کردن" }, "+");

    minus.addEventListener("click", () => step(-1));
    plus.addEventListener("click", () => step(1));

    // برچسب و شمارنده در یک ردیف (جای کمتر)
    options.append(
      el("div", { class: "opt-group opt-inline" },
        el("label", { class: "opt-legend", for: copiesInput.id }, label),
        el("div", { class: "stepper" }, minus, copiesInput, plus))
    );

  }

  // ---------- توضیحات ----------
  let notesInput = null;

  if (config.notes) {

    notesInput = el("textarea", {
      id: `print-${uid}-notes`,
      class: "notes-input",
      rows: "2",
      maxlength: String(config.notes.maxLength),
      placeholder: config.notes.placeholder || ""
    });

    options.append(
      el("div", { class: "opt-group" },
        el("label", { class: "opt-legend", for: notesInput.id }, config.notes.label),
        notesInput)
    );

  }

  // ---------- خواندن مقدارها ----------
  const readCopies = () => {

    if (!copiesInput) return null;

    const { min, max } = config.copies;

    const value = parseCopies();

    return Number.isInteger(value) && value >= min && value <= max ? value : null;

  };

  const checkedRadio = group =>
    options.querySelector(`input[name="print-${uid}-${group.id}"]:checked`);

  function getValues() {

    const values = {};
    const labels = {};

    groups.forEach(group => {

      const checked = checkedRadio(group);

      const option = group.options.find(item => checked && item.value === checked.value);

      values[group.id] = option ? option.value : null;
      labels[group.id] = option ? option.label : null;

    });

    if (copiesInput) values.copies = readCopies();

    if (notesInput) values.notes = notesInput.value.trim().slice(0, config.notes.maxLength);

    return { ...values, labels };

  }

  function getSummary() {

    const values = getValues();

    const parts = groups.map(group => values.labels[group.id]).filter(Boolean);

    if (copiesInput && values.copies) parts.push(`${faInt(values.copies)} نسخه`);

    return parts.join(" · ");

  }

  function validate() {

    const missing = groups.find(group => !checkedRadio(group));

    if (missing) return `لطفاً «${missing.label}» را انتخاب کنید.`;

    if (copiesInput && readCopies() === null) {
      return `تعداد نسخه باید بین ${faInt(config.copies.min)} و ${faInt(config.copies.max)} باشد.`;
    }

    return "";

  }

  // ---------- ظاهر: بخش باز و بسته‌شونده ----------
  const inlineSummary = el("span", { class: "fold-sum" });

  const fold = makeFold({
    className: "sub-fold print-fold",
    open: config.defaultOpen !== false,
    head: el("span", { class: "fold-text" },
      el("span", { class: "fold-title" }, config.title || "تنظیمات چاپ"),
      config.subtitle ? el("span", { class: "fold-sub" }, config.subtitle) : null,
      // هنگام بسته بودن، خلاصهٔ انتخاب‌ها اینجا دیده می‌شود
      inlineSummary),
    children: [options]
  });

  const refresh = () => {

    inlineSummary.textContent = getSummary();

    onChange();

  };

  options.addEventListener("change", refresh);
  options.addEventListener("input", refresh);

  // انیمیشن انتخاب فقط بعد از اولین نمایش فعال می‌شود (گزینه‌های پیش‌فرض بی‌صدا باشند)
  requestAnimationFrame(() => {
    requestAnimationFrame(() => options.classList.add("is-ready"));
  });

  refresh();

  return {

    element: fold.root,

    getValues,

    getSummary,

    validate,

    // کپی کردن گزینه‌ها از پوشهٔ دیگر (توضیحات کپی نمی‌شود)
    setValues(values) {

      if (!values) return;

      groups.forEach(group => {

        const wanted = values[group.id];

        // مقایسهٔ مستقیم (بدون ساخت انتخاب‌گر) تا مقدار غیرمنتظره مشکلی ایجاد نکند
        const input = Array.from(
          options.querySelectorAll(`input[name="print-${uid}-${group.id}"]`)
        ).find(item => item.value === String(wanted));

        if (input) input.checked = true;

      });

      if (copiesInput && values.copies) copiesInput.value = faInt(values.copies);

      refresh();

    },

    // اگر بسته باشد، باز می‌شود (برای نمایش خطا)
    reveal() {
      fold.setOpen(true);
    },

    // بعد از زدن «ارسال مدارک»، کادر جمع می‌شود تا فقط پیشرفت فایل‌ها دیده شود
    collapse() {
      fold.setOpen(false);
    },

    // هنگام ارسال، گزینه‌ها قفل می‌شوند
    setDisabled(value) {

      fold.root.classList.toggle("is-locked", value);

      options.querySelectorAll("input, textarea, button").forEach(item => {
        item.disabled = value;
      });

    }

  };

}

