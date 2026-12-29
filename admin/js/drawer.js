import { deleteRequest, updateRequest } from "./api.js";
import { downloadFolder, downloadSingle, supportsFolderPicker } from "./downloader.js";
import { createProgress } from "./progress.js";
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

// دانلود فعال (برای لغو هنگام بستن پنل)
let activeController = null;

function describeProgress(info) {

  const percent = info.totalBytes
    ? (info.loadedBytes / info.totalBytes) * 100
    : 0;

  return {
    percent,
    label:
      info.fileCount > 1
        ? "در حال دانلود فایل " + faNumber(info.fileIndex) +
          " از " + faNumber(info.fileCount)
        : "در حال دانلود فایل",
    detail:
      info.fileName + " · " +
      formatSize(info.loadedBytes) + " از " + formatSize(info.totalBytes)
  };

}

// ردیف‌های «تنظیمات چاپ» از روی داده‌ای که مشتری ثبت کرده (برچسب‌ها همراه سفارش ذخیره شده‌اند)
function printRows(options) {

  if (!options || typeof options !== "object") return null;

  const labels = options.labels && typeof options.labels === "object" ? options.labels : {};

  const rows = [
    ["اندازهٔ کاغذ", labels.size || options.size],
    ["رنگ چاپ", labels.color || options.color],
    ["نوع چاپ", labels.sides || options.sides],
    ["جنس کاغذ", labels.paper || options.paper],
    ["تعداد نسخه", options.copies ? faNumber(Number(options.copies) || 0) : null]
  ].filter(([, value]) => value);

  if (!rows.length && !options.notes) return null;

  return [
    rows.length
      ? h(
          "div",
          { class: "kv-list" },
          rows.map(([label, value]) =>
            h("div", { class: "kv-row" }, h("span", { class: "muted" }, label), h("strong", {}, String(value)))
          )
        )
      : null,
    options.notes
      ? h(
          "div",
          { class: "kv-notes" },
          h("span", { class: "muted block" }, "توضیحات مشتری"),
          h("p", {}, String(options.notes))
        )
      : null
  ];

}

// سفارش‌های قدیمی که پوشه ندارند: یک بخش «تنظیمات چاپ» جدا
function printSection(options) {

  const rows = printRows(options);

  if (!rows) return null;

  return h(
    "section",
    { class: "drawer-section" },
    h("div", { class: "section-head" }, h("h4", {}, "تنظیمات چاپ")),
    rows
  );

}

// گروه‌بندی فایل‌ها: سفارش‌های جدید پوشه دارند؛ سفارش‌های قدیمی یک گروه بدون نام هستند
function buildGroups(request) {

  if (Array.isArray(request.folders) && request.folders.length) {

    return request.folders.map(folder => ({
      name: String((folder && folder.name) || "پوشه"),
      print_options: folder && folder.print_options,
      files: Array.isArray(folder && folder.files) ? folder.files : []
    }));

  }

  return [{
    name: null,
    print_options: request.print_options,
    files: Array.isArray(request.files) ? request.files : []
  }];

}

function render() {

  $("#drawerTitle").textContent = current.customer_name;

  $("#drawerSub").textContent =
    formatDate(current.created_at) +
    (current.groups[0].name ? " · " + faNumber(current.groups.length) + " پوشه" : "") +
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

  // فایل‌ها و دانلود
  const progressSlot = h("div", { class: "progress-slot" });

  const downloadButtons = [];

  let hideTimer = null;

  async function runDownload(task) {

    if (activeController) return;

    clearTimeout(hideTimer);

    const controller = new AbortController();

    activeController = controller;

    downloadButtons.forEach(button => { button.disabled = true; });

    const progress = createProgress({ onCancel: () => controller.abort() });

    progressSlot.replaceChildren(progress.element);

    try {

      const result = await task({
        signal: controller.signal,
        onProgress: info => progress.update(describeProgress(info))
      });

      progress.done(result.message);

      toast(result.message);

      hideTimer = setTimeout(() => progressSlot.replaceChildren(), 8000);

    } catch (error) {

      if (error && error.name === "AbortError") {

        progress.cancelled();

        hideTimer = setTimeout(() => progressSlot.replaceChildren(), 3000);

      } else {

        progress.fail(error && error.message
          ? error.message
          : "دانلود انجام نشد. دوباره تلاش کنید.");

      }

    } finally {

      if (activeController === controller) activeController = null;

      downloadButtons.forEach(button => { button.disabled = false; });

    }

  }

  const folderMode = supportsFolderPicker();

  const downloadAllButton = h(
    "button",
    {
      class: "secondary",
      type: "button",
      title: folderMode
        ? "فایل‌ها داخل پوشه‌ای به نام مشتری ذخیره می‌شوند"
        : "فایل‌ها داخل یک ZIP با نام مشتری دانلود می‌شوند"
    },
    h("span", { "data-icon": "download" }),
    folderMode ? "دانلود همه در یک پوشه" : "دانلود همه (ZIP)"
  );

  downloadButtons.push(downloadAllButton);

  downloadAllButton.addEventListener("click", () => {

    const customer = current.customer_name;
    const groups = current.groups.map(group => ({ name: group.name, files: group.files }));

    runDownload(async ({ signal, onProgress }) => {

      const result = await downloadFolder({
        customerName: customer,
        groups,
        signal,
        onProgress
      });

      return {
        message: result.mode === "folder"
          ? faNumber(result.count) + " فایل در پوشهٔ «" + result.folderName + "» ذخیره شد."
          : "فایل «" + result.folderName + ".zip» دانلود شد."
      };

    });

  });

  const fileItem = file => {

    const button = h(
      "button",
      {
        class: "icon-btn",
        type: "button",
        "aria-label": "دانلود " + (file.original_name || "فایل"),
        "data-icon": "download"
      }
    );

    downloadButtons.push(button);

    button.addEventListener("click", () =>
      runDownload(async ({ signal, onProgress }) => {

        const result = await downloadSingle(file, { signal, onProgress });

        return { message: "«" + result.name + "» دانلود شد." };

      })
    );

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

  };

  const fileListFor = files =>
    files.length
      ? h("div", { class: "file-items" }, files.map(fileItem))
      : h("div", { class: "empty" }, "فایلی ثبت نشده است.");

  // دانلود فقط یک پوشه (داخل پوشه‌ای به نام مشتری و زیرپوشه‌ای به نام همان پوشه)
  const downloadOneFolderButton = group => {

    const button = h(
      "button",
      { class: "secondary", type: "button" },
      h("span", { "data-icon": "download" }),
      "دانلود این پوشه"
    );

    downloadButtons.push(button);

    button.addEventListener("click", () => {

      const customer = current.customer_name;

      runDownload(async ({ signal, onProgress }) => {

        const result = await downloadFolder({
          customerName: customer,
          groups: [{ name: group.name, files: group.files }],
          signal,
          onProgress
        });

        return {
          message: result.mode === "folder"
            ? faNumber(result.count) + " فایل در پوشهٔ «" + result.folderName + "» ذخیره شد."
            : "فایل «" + result.folderName + ".zip» دانلود شد."
        };

      });

    });

    return button;

  };

  // هر پوشه: عنوان، تنظیمات چاپ همان پوشه و فایل‌هایش
  const folderSection = group =>
    h(
      "section",
      { class: "drawer-section folder-section" },
      h(
        "div",
        { class: "section-head" },
        h("h4", {}, "پوشه: " + group.name),
        group.files.length ? downloadOneFolderButton(group) : null
      ),
      printRows(group.print_options),
      h("div", { class: "folder-files" }, fileListFor(group.files))
    );

  const isFolderOrder = Boolean(current.groups[0].name);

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

  const sections = [
    h(
      "section",
      { class: "drawer-section" },
      h("label", { for: "drawerStatus" }, "وضعیت"),
      h("div", { class: "status-row" }, select, badge(current.status))
    ),
    isFolderOrder
      ? h(
          "section",
          { class: "drawer-section" },
          h("div", { class: "section-head" },
            h("h4", {}, "پوشه‌ها و فایل‌ها"),
            current.files.length > 1 ? downloadAllButton : null),
          progressSlot
        )
      : null,
    isFolderOrder ? current.groups.map(folderSection) : null,
    isFolderOrder ? null : printSection(current.print_options),
    isFolderOrder
      ? null
      : h(
          "section",
          { class: "drawer-section" },
          h("div", { class: "section-head" }, h("h4", {}, "فایل‌ها"),
            current.files.length > 1 ? downloadAllButton : null),
          progressSlot,
          fileListFor(current.files)
        ),
    h(
      "section",
      { class: "drawer-section" },
      h("label", { for: "drawerNote" }, "یادداشت"),
      note,
      h("div", { class: "btn-row" }, saveNote)
    ),
    h("section", { class: "drawer-section" }, remove)
  ];

  // آرایه‌ها صاف و مقدارهای خالی (null) حذف می‌شوند؛ replaceChildren خودش null را به متن تبدیل می‌کند
  body.replaceChildren(...sections.flat(Infinity).filter(Boolean));

  initIcons(body);

}

export function openDrawer(request, callbacks = {}) {

  current = { ...request };

  current.groups = buildGroups(request);

  // فهرست تخت همهٔ فایل‌ها (برای آمار و حجم کل)
  current.files = current.groups.flatMap(group => group.files);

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

  // بستن پنل، دانلود در حال انجام را لغو می‌کند
  if (activeController) activeController.abort();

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

