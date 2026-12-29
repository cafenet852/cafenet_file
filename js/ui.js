// ابزارهای مشترک رابط کاربری: ساخت عنصر، آیکن‌ها و بخش باز و بسته‌شونده

const numberFormat = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });

export const toFa = value => numberFormat.format(value);

export function formatSize(bytes) {

  if (bytes < 1024) return toFa(bytes) + " بایت";

  if (bytes < 1024 * 1024) return toFa(bytes / 1024) + " کیلوبایت";

  if (bytes < 1024 * 1024 * 1024) {
    return toFa(bytes / (1024 * 1024)) + " مگابایت";
  }

  return toFa(bytes / (1024 * 1024 * 1024)) + " گیگابایت";

}

// ساخت عنصر DOM بدون innerHTML (متن کاربر هرگز به‌عنوان HTML تفسیر نمی‌شود)
export function el(tag, attrs = {}, ...children) {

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

  children.flat(Infinity).forEach(child => {

    if (child !== null && child !== undefined && child !== false) {
      element.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }

  });

  return element;

}

// آیکن‌های SVG ثابت
const ICON_PATHS = {
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  folderPlus: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 10.5v5M9.5 13h5"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  upload: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'
};

export function icon(name) {

  const template = document.createElement("template");

  template.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" ' +
    'aria-hidden="true" focusable="false">' +
    (ICON_PATHS[name] || "") +
    "</svg>";

  return template.content.firstElementChild;

}

/*
  بخش باز و بسته‌شونده (با فلش کوچک و انیمیشن نرم).
  head: محتوای دکمهٔ سرتیتر؛ tools: دکمه‌های کنار سرتیتر (مثل حذف)؛ children: محتوای داخل.
*/
let foldCounter = 0;

export function makeFold({ className = "", head, tools = [], children = [], open = true }) {

  const id = `fold-${++foldCounter}`;

  const toggle = el(
    "button",
    {
      class: "fold-toggle",
      type: "button",
      "aria-expanded": String(open),
      "aria-controls": id
    },
    head,
    el("span", { class: "fold-chevron", "aria-hidden": "true" }, icon("chevron"))
  );

  const body = el(
    "div",
    { class: "fold-body", id },
    el("div", { class: "fold-inner" }, children)
  );

  const root = el(
    "div",
    { class: ("fold " + className).trim() },
    el("div", { class: "fold-head" }, toggle, tools),
    body
  );

  function setOpen(value) {

    root.classList.toggle("is-collapsed", !value);

    toggle.setAttribute("aria-expanded", String(value));

    // وقتی بسته است، فوکوس صفحه‌کلید و صفحه‌خوان وارد محتوا نمی‌شود
    body.inert = !value;

  }

  toggle.addEventListener("click", () => setOpen(!fold.isOpen()));

  const fold = {
    root,
    toggle,
    body,
    setOpen,
    isOpen: () => !root.classList.contains("is-collapsed")
  };

  setOpen(open);

  return fold;

}
