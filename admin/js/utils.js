// ساخت عنصر DOM بدون innerHTML (متن همیشه امن است)
export function h(tag, attrs = {}, ...children) {

  const element = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs || {})) {

    if (value === null || value === undefined || value === false) continue;

    if (key === "class") {
      element.className = value;
    } else if (key.startsWith("on") && typeof value === "function") {
      element.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      element.setAttribute(key, "");
    } else {
      element.setAttribute(key, value);
    }

  }

  const append = child => {

    if (Array.isArray(child)) {
      child.forEach(append);
    } else if (child !== null && child !== undefined && child !== false) {
      element.append(
        child instanceof Node ? child : document.createTextNode(String(child))
      );
    }

  };

  children.forEach(append);

  return element;

}

export const $ = (selector, root = document) => root.querySelector(selector);

// ---------- اعداد و حجم ----------
const numberFormat = new Intl.NumberFormat("fa-IR", {
  maximumFractionDigits: 1
});

export const faNumber = value => numberFormat.format(value);

export function formatSize(bytes) {

  const size = Number(bytes) || 0;

  if (size < 1024) return faNumber(size) + " بایت";

  if (size < 1024 * 1024) return faNumber(size / 1024) + " کیلوبایت";

  if (size < 1024 * 1024 * 1024) {
    return faNumber(size / (1024 * 1024)) + " مگابایت";
  }

  return faNumber(size / (1024 * 1024 * 1024)) + " گیگابایت";

}

export function totalSize(files) {

  return (files || []).reduce((sum, file) => sum + (Number(file.size) || 0), 0);

}

// ---------- تاریخ شمسی (به وقت تهران) ----------
const TIME_ZONE = "Asia/Tehran";

const dayKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });

const timeFormat = new Intl.DateTimeFormat("fa-IR", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false
});

const dateFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

const weekdayFormat = new Intl.DateTimeFormat("fa-IR", {
  timeZone: TIME_ZONE,
  weekday: "long"
});

// کلید روز به شکل YYYY-MM-DD به وقت تهران
export const dayKey = date => dayKeyFormat.format(date);

export const weekdayName = date => weekdayFormat.format(date);

export function formatDate(iso) {

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "—";

  const now = new Date();

  const key = dayKey(date);

  if (key === dayKey(now)) {
    return "امروز، " + timeFormat.format(date);
  }

  if (key === dayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000))) {
    return "دیروز، " + timeFormat.format(date);
  }

  return dateFormat.format(date) + "، " + timeFormat.format(date);

}

// ---------- وضعیت‌ها ----------
export const STATUS = {
  new: { label: "جدید", cls: "new" },
  review: { label: "در حال بررسی", cls: "review" },
  done: { label: "تکمیل‌شده", cls: "done" },
  fix: { label: "نیازمند اصلاح", cls: "fix" }
};

export const STATUS_ORDER = ["new", "review", "done", "fix"];

export function badge(status) {

  const info = STATUS[status] || STATUS.new;

  return h("span", { class: "badge " + info.cls }, info.label);

}

// ---------- پیام و تأیید ----------
let toastTimer = null;

export function toast(message, isError = false) {

  const element = $("#toast");

  element.textContent = message;

  element.classList.toggle("error", isError);

  element.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => element.classList.remove("show"), 3200);

}

export function confirmDialog({ title, text, confirmLabel = "تأیید", danger = false }) {

  const dialog = $("#confirmDialog");

  $("#confirmTitle").textContent = title;
  $("#confirmText").textContent = text;

  const ok = $("#confirmOk");

  ok.textContent = confirmLabel;
  ok.className = danger ? "danger-solid" : "primary";

  return new Promise(resolve => {

    dialog.addEventListener(
      "close",
      () => resolve(dialog.returnValue === "ok"),
      { once: true }
    );

    dialog.returnValue = "";

    dialog.showModal();

  });

}

// ---------- وضعیت بارگذاری و خطا ----------
export const loadingBlock = () =>
  h("div", { class: "empty", role: "status" }, "در حال بارگذاری...");

export function errorBlock(error, retry) {

  return h(
    "div",
    { class: "empty error-block", role: "alert" },
    h("p", {}, error && error.message
      ? error.message
      : "خطایی رخ داد. دوباره تلاش کنید."),
    retry
      ? h("button", { class: "secondary", type: "button", onclick: retry }, "تلاش دوباره")
      : null
  );

}

export function debounce(fn, delay = 300) {

  let timer = null;

  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };

}
