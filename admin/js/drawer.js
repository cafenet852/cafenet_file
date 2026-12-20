import { deleteRequest, getDownloadUrl, updateRequest } from "./api.js";
import { initIcons } from "./icons.js";
import {
  $,
  STATUS,
  STATUS_ORDER,
  badge,
  confirmDialog,
  faNumber,
  formatDate,
  formatSize,
  h,
  toast,
  totalSize
} from "./utils.js";

let current = null;
let hooks = {};
let lastFocus = null;

const drawer = () => $("#drawer");
const backdrop = () => $("#drawerBackdrop");

function extensionOf(name) {

  return name && name.includes(".")
    ? name.split(".").pop().slice(0, 5).toUpperCase()
    : "FILE";

}

function startDownload(url) {

  const link = document.createElement("a");

  link.href = url;
  link.rel = "noopener";

  document.body.append(link);
  link.click();
  link.remove();

}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function downloadOne(file, button) {

  button.disabled = true;

  try {
    startDownload(await getDownloadUrl(file));
  } catch (error) {
    toast(error.message, true);
  } finally {
    button.disabled = false;
  }

}

async function downloadAll(button) {

  button.disabled = true;

  try {

    for (const file of current.files) {

      startDownload(await getDownloadUrl(file));

      await wait(600);

    }

    toast("اگر مرورگر چند دانلود را مسدود کرد، اجازه بدهید.");

  } catch (error) {

    toast(error.message, true);

  } finally {

    button.disabled = false;

  }

}

function render() {

  $("#drawerTitle").textContent = current.customer_name;

  $("#drawerSub").textContent =
    formatDate(current.created_at) +
    " · " + faNumber(current.files.length) + " فایل" +
    " · " + formatSize(totalSize(current.files));

  const body = $("#drawerBody");

  // وضعیت
  const select = h(
    "select",
    { class: "field", id: "drawerStatus" },
    STATUS_ORDER.map(key =>
      h("option", { value: key }, STATUS[key].label)
    )
  );

  select.value = current.status;

  select.addEventListener("change", async () => {

    const previous = current.status;

    select.disabled = true;

    try {

      await updateRequest(current.id, { status: select.value });

      current.status = select.value;

      toast("وضعیت درخواست تغییر کرد.");

      if (hooks.onChange) hooks.onChange(current);

    } catch (error) {

      select.value = previous;

      toast(error.message, true);

    } finally {

      select.disabled = false;

    }

  });

  // فایل‌ها
  const downloadAllButton = h(
    "button",
    { class: "secondary", type: "button" },
    h("span", { "data-icon": "download" }),
    "دانلود همهٔ فایل‌ها"
  );

  downloadAllButton.addEventListener("click", () =>
    downloadAll(downloadAllButton)
  );

  const fileList = current.files.length
    ? current.files.map(file => {

        const button = h(
          "button",
          {
            class: "icon-btn",
            type: "button",
            "aria-label": "دانلود " + (file.original_name || "فایل"),
            "data-icon": "download"
          }
        );

        button.addEventListener("click", () => downloadOne(file, button));

        return h(
          "div",
          { class: "file-item" },
          h("span", { class: "file-type" }, extensionOf(file.original_name)),
          h(
            "div",
            { class: "file-info" },
            h("span", { class: "file-name" }, file.original_name || "بدون نام"),
            h("span", { class: "muted" }, formatSize(file.size))
          ),
          button
        );

      })
    : h("div", { class: "empty" }, "فایلی ثبت نشده است.");

  // یادداشت
  const note = h("textarea", {
    class: "field",
    id: "drawerNote",
    rows: "4",
    maxlength: "1000",
    placeholder: "یادداشت داخلی (برای مشتری نمایش داده نمی‌شود)"
  });

  note.value = current.note || "";

  const saveNote = h("button", { class: "primary", type: "button" }, "ذخیره یادداشت");

  saveNote.addEventListener("click", async () => {

    saveNote.disabled = true;

    try {

      await updateRequest(current.id, { note: note.value.trim() || null });

      current.note = note.value.trim() || null;

      toast("یادداشت ذخیره شد.");

      if (hooks.onChange) hooks.onChange(current);

    } catch (error) {

      toast(error.message, true);

    } finally {

      saveNote.disabled = false;

    }

  });

  // حذف
  const remove = h(
    "button",
    { class: "danger", type: "button" },
    h("span", { "data-icon": "trash" }),
    "حذف درخواست و فایل‌ها"
  );

  remove.addEventListener("click", async () => {

    const confirmed = await confirmDialog({
      title: "حذف درخواست",
      text:
        "درخواست «" + current.customer_name +
        "» همراه با همهٔ فایل‌هایش برای همیشه حذف می‌شود و قابل بازگشت نیست.",
      confirmLabel: "حذف برای همیشه",
      danger: true
    });

    if (!confirmed) return;

    remove.disabled = true;

    try {

      const removed = current;

      await deleteRequest(removed);

      close();

      toast("درخواست حذف شد.");

      if (hooks.onDelete) hooks.onDelete(removed);

    } catch (error) {

      remove.disabled = false;

      toast(error.message, true);

    }

  });

  body.replaceChildren(
    h(
      "section",
      { class: "drawer-section" },
      h("label", { for: "drawerStatus" }, "وضعیت"),
      h("div", { class: "status-row" }, select, badge(current.status))
    ),
    h(
      "section",
      { class: "drawer-section" },
      h("div", { class: "section-head" }, h("h4", {}, "فایل‌ها"),
        current.files.length > 1 ? downloadAllButton : null),
      h("div", { class: "file-items" }, fileList)
    ),
    h(
      "section",
      { class: "drawer-section" },
      h("label", { for: "drawerNote" }, "یادداشت"),
      note,
      h("div", { class: "btn-row" }, saveNote)
    ),
    h("section", { class: "drawer-section" }, remove)
  );

  initIcons(body);

}

export function openDrawer(request, callbacks = {}) {

  current = {
    ...request,
    files: Array.isArray(request.files) ? request.files : []
  };

  hooks = callbacks;

  lastFocus = document.activeElement;

  render();

  const element = drawer();

  element.inert = false;
  element.classList.add("open");

  backdrop().hidden = false;

  $("#drawerClose").focus();

}

export function close() {

  const element = drawer();

  element.classList.remove("open");
  element.inert = true;

  backdrop().hidden = true;

  current = null;

  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();

}

export function initDrawer() {

  $("#drawerClose").addEventListener("click", close);
  backdrop().addEventListener("click", close);

  document.addEventListener("keydown", event => {

    if (event.key === "Escape" && drawer().classList.contains("open")) {

      // اگر پنجرهٔ تأیید باز است، Esc فقط همان را می‌بندد
      if (!$("#confirmDialog").open) close();

    }

  });

}

