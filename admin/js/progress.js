import { h, faNumber } from "./utils.js";

// نوار پیشرفت دانلود با انیمیشن ملایم؛ خروجی: { element, update, done, fail, cancelled }
export function createProgress({ onCancel } = {}) {

  const label = h("span", { class: "dl-label", id: "dlLabel" }, "در حال آماده‌سازی...");
  const percent = h("strong", { class: "dl-percent" }, "۰٪");
  const fill = h("div", { class: "dl-fill" });

  const track = h(
    "div",
    {
      class: "dl-track",
      role: "progressbar",
      "aria-labelledby": "dlLabel",
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": "0"
    },
    fill
  );

  const detail = h("small", { class: "dl-detail" });

  const cancel = h("button", { class: "dl-cancel", type: "button" }, "لغو");

  if (onCancel) {
    cancel.addEventListener("click", () => {
      cancel.disabled = true;
      onCancel();
    });
  }

  const element = h(
    "div",
    { class: "dl-progress is-active", role: "status" },
    h("div", { class: "dl-head" }, label, percent),
    track,
    h("div", { class: "dl-foot" }, detail, onCancel ? cancel : null)
  );

  const setState = state => {

    element.classList.toggle("is-active", state === "active");
    element.classList.toggle("is-done", state === "done");
    element.classList.toggle("is-error", state === "error");

    cancel.hidden = state !== "active";

  };

  const setValue = value => {

    const clamped = Math.max(0, Math.min(100, Math.round(value)));

    fill.style.width = clamped + "%";

    track.setAttribute("aria-valuenow", String(clamped));

    percent.textContent = faNumber(clamped) + "٪";

  };

  return {

    element,

    update({ percent: value, label: text, detail: info }) {

      setState("active");

      // تا پایان کامل، حداکثر ۹۹٪ نشان داده می‌شود
      setValue(Math.min(99, value));

      label.textContent = text;
      detail.textContent = info || "";

    },

    done(message) {

      setState("done");
      setValue(100);

      label.textContent = "دانلود کامل شد";
      detail.textContent = message || "";

    },

    fail(message) {

      setState("error");

      label.textContent = "دانلود کامل نشد";
      detail.textContent = message || "";

    },

    cancelled() {

      setState("error");

      label.textContent = "دانلود لغو شد";
      detail.textContent = "";

    }

  };

}
