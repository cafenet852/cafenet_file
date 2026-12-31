import {
  createSubmissionId,
  finalizeSubmission,
  isSupabaseConfigured,
  uploadFile
} from "./supabase.js";

import { createPrintOptions } from "./print.js";
import { el, formatSize, icon, makeFold, toFa } from "./ui.js";

const MAX_FOLDER_NAME = 40;

export function initializeUpload({ config }) {

  const form = document.querySelector("#uploadForm");
  const foldersEl = document.querySelector("#folders");
  const addButton = document.querySelector("#addFolderBtn");
  const message = document.querySelector("#formMessage");
  const nameInput = document.querySelector("#customerName");
  const honeypot = document.querySelector("#website");
  const submitButton = document.querySelector("#submitButton");

  const allowedExtensions = config.allowedExtensions || [];
  const blockedExtensions = config.blockedExtensions || [];
  const maxFolders = config.maxFolders || 20;

  // هر پوشه: { id, customName, entries, print, ui }
  // هر فایل: { id, file, status, loaded, error, stored, dom }
  // status: idle | queued | uploading | done | error
  let folders = [];
  let nextFolderId = 1;
  let nextEntryId = 1;

  let submissionId = null;
  let busy = false;
  let finalized = false;

  // ---------- ابزارها ----------
  function showMessage(text, error = false) {

    message.textContent = text;

    message.classList.toggle("error", error);

  }

  const getExtension = name =>
    name.includes(".") ? name.split(".").pop().toLowerCase() : "";

  // نام نمایشی بدون پسوند (پسوند در برچسب کنار فایل دیده می‌شود)؛ نام کامل در title می‌ماند
  const displayName = name => {

    const dot = name.lastIndexOf(".");

    return dot > 0 && dot < name.length - 1 ? name.slice(0, dot) : name;

  };

  const allEntries = () => folders.flatMap(folder => folder.entries);

  const folderName = folder =>
    folder.customName || `پوشه ${toFa(folders.indexOf(folder) + 1)}`;

  // ---------- نوار پیشرفت باریک سرتیتر پوشه (جمع پیشرفت همهٔ فایل‌های پوشه) ----------
  function renderFolderBar(folder) {

    const bar = folder.ui.bar;

    if (!bar) return;

    const entries = folder.entries;

    const started = entries.some(item => item.status !== "idle");

    const total = entries.reduce((sum, item) => sum + item.file.size, 0);

    const sent = entries.reduce((sum, item) => {

      if (item.status === "done") return sum + item.file.size;

      if (item.status === "uploading") return sum + Math.min(item.loaded, item.file.size);

      return sum;

    }, 0);

    const allDone = entries.length > 0 && entries.every(item => item.status === "done");

    // تا ثبت نهایی، حداکثر ۹۹٪ نشان داده می‌شود
    const percent = allDone ? 100 : Math.min(99, total ? Math.floor((sent / total) * 100) : 0);

    bar.root.classList.toggle("is-live", started);
    bar.root.classList.toggle("has-error", entries.some(item => item.status === "error"));
    bar.root.classList.toggle("is-done", allDone);

    bar.fill.style.width = percent + "%";

  }

  // ---------- خلاصهٔ سرتیتر هر پوشه ----------
  function renderFolderSummary(folder) {

    const count = folder.entries.length;

    const total = folder.entries.reduce((sum, item) => sum + item.file.size, 0);

    const parts = [count ? `${toFa(count)} فایل · ${formatSize(total)}` : "بدون فایل"];

    const started = folder.entries.some(item => item.status !== "idle");

    if (started) {

      const done = folder.entries.filter(item => item.status === "done").length;
      const failed = folder.entries.filter(item => item.status === "error").length;

      parts.push(`${toFa(done)} از ${toFa(count)} ارسال شد`);

      if (failed) parts.push(`${toFa(failed)} خطا`);

    }

    folder.ui.sum.textContent = parts.join(" · ");

    // وضعیت ارسال همیشه دیده می‌شود؛ بقیهٔ خلاصه فقط وقتی پوشه بسته است (با CSS)
    folder.ui.sum.classList.toggle("is-live", started);

    // کادر رها کردن: با داشتن فایل، به یک نوار باریک تبدیل می‌شود
    folder.ui.dropZone.classList.toggle("is-compact", count > 0);

    folder.ui.dropStrong.textContent =
      count > 0 ? "افزودن فایل‌های بیشتر" : "فایل‌ها را اینجا رها کنید";

    renderFolderBar(folder);

    folder.ui.sum.classList.toggle(
      "has-error",
      folder.entries.some(item => item.status === "error")
    );

    folder.ui.printSum.textContent = folder.print ? folder.print.getSummary() : "";

    folder.ui.filesSum.textContent =
      count ? `${toFa(count)} فایل · ${formatSize(total)}` : "";

    folder.ui.filesFold.root.hidden = count === 0;

  }

  function renderNames() {

    folders.forEach(folder => {

      folder.ui.name.textContent = folderName(folder);

      // حذف فقط وقتی بیش از یک پوشه هست و فایلی از آن ارسال نشده است
      folder.ui.remove.hidden =
        busy ||
        folders.length < 2 ||
        folder.entries.some(item => item.status === "done");

      folder.ui.rename.disabled = busy;

    });

    addButton.disabled = busy;

  }

  // ---------- ردیف هر فایل ----------
  function applyRow(entry) {

    const dom = entry.dom;

    if (!dom) return;

    const total = entry.file.size || 1;

    // تا رسیدن پاسخ سرور، حداکثر ۹۹٪ نشان داده می‌شود
    const percent =
      entry.status === "done"
        ? 100
        : Math.min(99, Math.floor((entry.loaded / total) * 100));

    dom.row.dataset.status = entry.status;

    dom.progress.hidden = entry.status === "idle";

    dom.fill.style.width = percent + "%";

    dom.track.setAttribute("aria-valuenow", String(percent));

    switch (entry.status) {

      case "queued":
        dom.text.textContent = "در صف ارسال";
        break;

      case "uploading":
        dom.text.textContent =
          "در حال ارسال… " + toFa(percent) + "٪ · " +
          formatSize(entry.loaded) + " از " + formatSize(entry.file.size);
        break;

      case "done":
        dom.text.textContent = "ارسال شد ✓";
        break;

      case "error":
        dom.text.textContent = entry.error;
        break;

      default:
        dom.text.textContent = "";

    }

    dom.retry.hidden = entry.status !== "error";
    dom.retry.disabled = busy;

    // حذف فقط برای فایل‌هایی که ارسال نشده‌اند
    dom.remove.hidden =
      busy || !(entry.status === "idle" || entry.status === "error");

  }

  function buildRow(entry) {

    const extension = getExtension(entry.file.name);

    const remove = el("button", {
      class: "remove-file",
      type: "button",
      "data-action": "remove",
      "aria-label": "حذف فایل " + entry.file.name
    }, "×");

    const fill = el("div", { class: "file-fill" });

    const track = el("div", {
      class: "file-track",
      role: "progressbar",
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": "0",
      "aria-label": "پیشرفت ارسال " + entry.file.name
    }, fill);

    const text = el("span", { class: "file-status" });

    const retry = el("button", {
      class: "retry-file",
      type: "button",
      "data-action": "retry"
    }, "تلاش دوباره");

    const progress = el("div", { class: "file-progress", hidden: true },
      track,
      el("div", { class: "file-status-row" }, text, retry)
    );

    const row = el("div", { class: "file-row", "data-id": String(entry.id) },
      el("div", { class: "file-top" },
        el("span", { class: "file-type" }, (extension || "FILE").toUpperCase().slice(0, 5)),
        el("div", { class: "file-info" },
          el("span", { class: "file-name", title: entry.file.name }, displayName(entry.file.name)),
          el("span", { class: "file-meta" }, "حجم: " + formatSize(entry.file.size))
        ),
        remove
      ),
      progress
    );

    entry.dom = { row, fill, track, text, retry, remove, progress };

    applyRow(entry);

    return row;

  }

  function renderFolderFiles(folder) {

    folder.ui.fileList.replaceChildren(...folder.entries.map(buildRow));

    renderFolderSummary(folder);

  }

  // ---------- افزودن فایل به یک پوشه ----------
  function addFiles(folder, files) {

    if (busy) return;

    // با انتخاب فایل جدید بعد از یک ارسال موفق، سفارش تازه شروع می‌شود
    if (finalized) {
      resetOrder();
      folder = folders[0];
    }

    const errors = [];

    for (const file of Array.from(files)) {

      const extension = getExtension(file.name);

      if (blockedExtensions.includes(extension)) {
        errors.push(`ارسال فایل ${file.name} به دلایل امنیتی مجاز نیست.`);
        continue;
      }

      if (allowedExtensions.length > 0 && !allowedExtensions.includes(extension)) {
        errors.push(`فرمت فایل ${file.name} مجاز نیست.`);
        continue;
      }

      if (file.size > config.maxFileSizeMB * 1024 * 1024) {
        errors.push(
          `حجم فایل ${file.name} بیشتر از ${toFa(config.maxFileSizeMB)} مگابایت است.`
        );
        continue;
      }

      // تکراری بودن فقط داخل همین پوشه بررسی می‌شود
      // (ممکن است همان فایل با تنظیمات چاپ دیگر در پوشهٔ دیگر هم لازم باشد)
      const duplicate = folder.entries.some(item =>
        item.file.name === file.name &&
        item.file.size === file.size &&
        item.file.lastModified === file.lastModified
      );

      if (duplicate) continue;

      if (config.maxTotalSizeMB) {

        const currentTotal = allEntries().reduce((sum, item) => sum + item.file.size, 0);

        if (currentTotal + file.size > config.maxTotalSizeMB * 1024 * 1024) {
          errors.push(
            `با افزودن ${file.name}، مجموع حجم از ${toFa(config.maxTotalSizeMB)} مگابایت بیشتر می‌شود.`
          );
          continue;
        }

      }

      if (allEntries().length >= config.maxFiles) {
        errors.push(`حداکثر ${toFa(config.maxFiles)} فایل در هر سفارش مجاز است.`);
        break;
      }

      folder.entries.push({
        id: nextEntryId++,
        file,
        status: "idle",
        loaded: 0,
        error: "",
        stored: null,
        dom: null
      });

    }

    renderFolderFiles(folder);

    // اگر خطاها زیاد بود، فقط سه مورد اول و تعداد بقیه نمایش داده می‌شود
    const shown = errors.slice(0, 3);

    if (errors.length > 3) {
      shown.push(`و ${toFa(errors.length - 3)} مورد دیگر.`);
    }

    showMessage(shown.join(" "), errors.length > 0);

  }

  // ---------- ساخت یک پوشه ----------
  function createFolder({ copyFrom = null, animate = false } = {}) {

    const folder = {
      id: nextFolderId++,
      customName: "",
      entries: [],
      print: null,
      ui: {}
    };

    // ورودی فایل و کادر رهاکردن
    const inputId = `files-input-${folder.id}`;

    const input = el("input", {
      id: inputId,
      class: "visually-hidden",
      type: "file",
      multiple: config.multiple !== false
    });

    if (allowedExtensions.length > 0) {
      input.accept = allowedExtensions.map(ext => "." + ext).join(",");
    }

    const dropStrong = el("strong", {}, "فایل‌ها را اینجا رها کنید");

    const dropZone = el("label", { class: "drop-zone", for: inputId },
      el("span", { class: "upload-symbol", "aria-hidden": "true" }, icon("upload")),
      dropStrong,
      el("span", { class: "drop-text" }, "یا برای انتخاب فایل کلیک کنید"),
      input
    );

    input.addEventListener("change", event => {

      addFiles(folder, event.target.files);

      // امکان انتخاب دوبارهٔ همان فایل
      input.value = "";

    });

    ["dragenter", "dragover"].forEach(eventName => {
      dropZone.addEventListener(eventName, event => {
        event.preventDefault();
        dropZone.classList.add("is-dragging");
      });
    });

    ["dragleave", "drop"].forEach(eventName => {
      dropZone.addEventListener(eventName, event => {
        event.preventDefault();
        dropZone.classList.remove("is-dragging");
      });
    });

    dropZone.addEventListener("drop", event => {
      addFiles(folder, event.dataTransfer.files);
    });

    // فهرست فایل‌ها (باز و بسته‌شونده)
    const fileList = el("div", { class: "file-list" });

    const filesSum = el("span", { class: "fold-sum is-always" });

    const filesFold = makeFold({
      className: "sub-fold files-fold",
      open: true,
      head: el("span", { class: "fold-text" },
        el("span", { class: "fold-title" }, "فایل‌ها"),
        filesSum),
      children: [fileList]
    });

    filesFold.root.hidden = true;

    // حذف و تلاش دوباره (روی ردیف هر فایل)
    fileList.addEventListener("click", event => {

      const button = event.target.closest("[data-action]");

      if (!button || busy) return;

      const row = button.closest("[data-id]");

      const entry = folder.entries.find(item => String(item.id) === row.dataset.id);

      if (!entry) return;

      if (button.dataset.action === "remove") {

        if (entry.status !== "idle" && entry.status !== "error") return;

        folder.entries = folder.entries.filter(item => item !== entry);

        if (!allEntries().length) submissionId = null;

        renderFolderFiles(folder);
        renderNames();

        showMessage("");

        return;

      }

      if (button.dataset.action === "retry") {

        showMessage("");

        run(async () => {

          await uploadEntry(folder, entry);

          // اگر با این تلاش همهٔ فایل‌ها ارسال شدند، سفارش خودکار ثبت می‌شود
          if (allEntries().every(item => item.status === "done")) {
            await finalizeIfComplete();
          }

        });

      }

    });

    // تنظیمات چاپ همین پوشه
    folder.print = createPrintOptions(
      config.printOptions,
      String(folder.id),
      // در لحظهٔ ساخت، سرتیتر پوشه هنوز وجود ندارد؛ بعداً خلاصه‌ها یک‌جا ساخته می‌شود
      () => {
        if (folder.ui.sum) renderFolderSummary(folder);
      }
    );

    if (folder.print && copyFrom && copyFrom.print) {
      folder.print.setValues(copyFrom.print.getValues());
    }

    // سرتیتر پوشه
    const name = el("span", { class: "folder-name" });
    const sum = el("span", { class: "folder-sum" });
    const printSum = el("span", { class: "folder-sum folder-sum-print" });

    const barFill = el("span", { class: "folder-bar-fill" });
    const barRoot = el("span", { class: "folder-bar", "aria-hidden": "true" }, barFill);

    const rename = el("button", {
      class: "fold-tool",
      type: "button",
      "aria-label": "تغییر نام پوشه"
    }, icon("pencil"));

    const remove = el("button", {
      class: "fold-tool is-danger",
      type: "button",
      "aria-label": "حذف پوشه"
    }, icon("close"));

    // ردیف تغییر نام
    const renameInput = el("input", {
      class: "rename-input",
      type: "text",
      maxlength: String(MAX_FOLDER_NAME),
      "aria-label": "نام پوشه"
    });

    const renameRow = el("div", { class: "rename-row", hidden: true },
      renameInput,
      el("span", { class: "rename-hint" }, "Enter برای ثبت")
    );

    // زدن روی مداد هنگام ویرایش، ابتدا blur ورودی را فعال می‌کند (ثبت) و سپس کلیک می‌آید؛
    // این زمان‌سنج جلوی باز شدن دوبارهٔ کادر را می‌گیرد
    let lastCommit = 0;

    const commitRename = () => {

      if (renameRow.hidden) return;

      lastCommit = Date.now();

      const value = renameInput.value
        .replace(/[\u0000-\u001f]/g, "")
        .trim()
        .slice(0, MAX_FOLDER_NAME);

      folder.customName = value;

      renameRow.hidden = true;

      renderNames();

    };

    rename.addEventListener("click", () => {

      if (busy) return;

      if (Date.now() - lastCommit < 300) return;

      if (!renameRow.hidden) {
        commitRename();
        return;
      }

      renameInput.value = folderName(folder);
      renameRow.hidden = false;
      renameInput.focus();
      renameInput.select();

    });

    renameInput.addEventListener("keydown", event => {

      if (event.key === "Enter") {
        event.preventDefault();
        commitRename();
      } else if (event.key === "Escape") {
        renameRow.hidden = true;
      }

    });

    renameInput.addEventListener("blur", commitRename);

    remove.addEventListener("click", () => {

      if (busy) return;

      removeFolder(folder);

    });

    const fold = makeFold({
      className: "folder-fold",
      open: true,
      head: el("span", { class: "folder-head" },
        el("span", { class: "folder-icon", "aria-hidden": "true" }, icon("folder")),
        el("span", { class: "folder-text" }, name, sum, printSum, barRoot)),
      tools: [rename, remove],
      children: [renameRow, dropZone, filesFold.root, folder.print ? folder.print.element : null]
    });

    const root = el("div", { class: "upload-card folder-card" + (animate ? " is-new" : ""), "data-folder": String(folder.id) },
      fold.root);

    folder.ui = {
      root, fold, name, sum, printSum, rename, remove, fileList, filesSum, filesFold, input,
      dropZone, dropStrong, bar: { root: barRoot, fill: barFill }
    };

    folders.push(folder);

    foldersEl.append(root);

    renderFolderSummary(folder);
    renderNames();

    return folder;

  }

  function removeFolder(folder) {

    if (folders.length < 2 || folder.entries.some(item => item.status === "done")) return;

    folders = folders.filter(item => item !== folder);

    if (!allEntries().length) submissionId = null;

    const root = folder.ui.root;

    root.classList.add("is-removing");

    const finish = () => root.remove();

    root.addEventListener("animationend", finish, { once: true });

    // اگر انیمیشن اجرا نشد (مثلاً کاهش حرکت)، بعد از مدتی حذف می‌شود
    setTimeout(finish, 400);

    renderNames();

    showMessage("");

  }

  // سفارش تازه: همهٔ پوشه‌ها پاک می‌شود و یک پوشهٔ خالی ساخته می‌شود
  function resetOrder() {

    folders = [];
    finalized = false;
    submissionId = null;

    foldersEl.replaceChildren();

    createFolder();

    showMessage("");

  }

  // ---------- قفل شدن هنگام ارسال ----------
  function setBusy(value) {

    busy = value;

    form.classList.toggle("is-sending", value);

    nameInput.disabled = value;

    submitButton.disabled = value;

    submitButton.textContent = value ? "در حال ارسال..." : "ارسال مدارک";

    folders.forEach(folder => {

      if (folder.print) folder.print.setDisabled(value);

      folder.entries.forEach(applyRow);

    });

    renderNames();

  }

  async function run(task) {

    setBusy(true);

    try {

      await task();

    } catch (error) {

      showMessage(error.message || "ارسال انجام نشد. دوباره تلاش کنید.", true);

    } finally {

      setBusy(false);

    }

  }

  // ---------- ارسال هر فایل ----------
  async function uploadEntry(folder, entry) {

    entry.status = "uploading";
    entry.loaded = 0;
    entry.error = "";

    applyRow(entry);
    renderFolderSummary(folder);

    try {

      entry.stored = await uploadFile({
        submissionId,
        file: entry.file,
        index: allEntries().indexOf(entry),
        onProgress: loaded => {
          entry.loaded = loaded;
          applyRow(entry);
          renderFolderBar(folder);
        }
      });

      entry.status = "done";
      entry.loaded = entry.file.size;

    } catch (error) {

      entry.status = "error";
      entry.error = error.message || "ارسال انجام نشد.";

      // پوشه و فهرست فایل‌ها باز می‌شوند تا دکمهٔ «تلاش دوباره» دیده شود
      folder.ui.fold.setOpen(true);
      folder.ui.filesFold.setOpen(true);

    }

    applyRow(entry);
    renderFolderSummary(folder);

  }

  async function sendPending() {

    const pending = [];

    folders.forEach(folder => {

      folder.entries.forEach(item => {

        if (item.status === "idle" || item.status === "error") {
          pending.push([folder, item]);
        }

      });

    });

    pending.forEach(([folder, item]) => {
      item.status = "queued";
      item.error = "";
      applyRow(item);
      renderFolderSummary(folder);
    });

    for (const [folder, item] of pending) {
      await uploadEntry(folder, item);
    }

  }

  // ---------- ثبت نهایی (وقتی همهٔ فایل‌ها ارسال شده‌اند) ----------
  function validateOrder() {

    if (!nameInput.value.trim()) {
      nameInput.focus();
      return "لطفاً نام و نام خانوادگی را وارد کنید.";
    }

    for (const folder of folders) {

      if (!folder.entries.length || !folder.print) continue;

      const problem = folder.print.validate();

      if (problem) {

        // پوشه و کادر چاپ باز می‌شود تا کاربر خطا را ببیند
        folder.ui.fold.setOpen(true);
        folder.print.reveal();

        return `${folderName(folder)}: ${problem}`;

      }

    }

    return "";

  }

  async function finalizeIfComplete() {

    const entries = allEntries();

    if (!entries.length || entries.some(item => item.status !== "done")) {
      return false;
    }

    const problem = validateOrder();

    if (problem) {
      showMessage(problem, true);
      return false;
    }

    // پوشه‌های خالی نادیده گرفته می‌شوند
    const payload = folders
      .filter(folder => folder.entries.length)
      .map(folder => ({
        name: folderName(folder),
        print_options: folder.print ? folder.print.getValues() : null,
        files: folder.entries.map(item => item.stored)
      }));

    await finalizeSubmission({
      submissionId,
      customerName: nameInput.value.trim(),
      folders: payload
    });

    finalized = true;
    submissionId = null;

    nameInput.value = "";

    showMessage("مدارک شما با موفقیت ارسال شد.");

    return true;

  }

  // ---------- رویدادها ----------
  window.addEventListener("beforeunload", event => {

    if (busy) {
      event.preventDefault();
      event.returnValue = "";
    }

  });

  // اگر فایل بیرون از کادر رها شود، مرورگر آن را باز نکند
  ["dragover", "drop"].forEach(eventName => {
    window.addEventListener(eventName, event => event.preventDefault());
  });

  addButton.addEventListener("click", () => {

    if (busy) return;

    if (finalized) resetOrder();

    if (folders.length >= maxFolders) {
      showMessage(`حداکثر ${toFa(maxFolders)} پوشه در هر سفارش مجاز است.`, true);
      return;
    }

    showMessage("");

    const previous = folders[folders.length - 1];

    // پوشه‌های قبلی جمع می‌شوند تا صفحه بلند نشود
    folders.forEach(folder => folder.ui.fold.setOpen(false));

    // انیمیشن کوتاه روی دکمه
    addButton.classList.remove("is-pressed");
    void addButton.offsetWidth;
    addButton.classList.add("is-pressed");

    const folder = createFolder({ copyFrom: previous, animate: true });

    folder.ui.root.scrollIntoView({ behavior: "smooth", block: "nearest" });

  });

  form.addEventListener("submit", event => {

    event.preventDefault();

    if (busy) return;

    // ربات‌ها فیلد مخفی را پر می‌کنند؛ بدون ارسال، موفقیت نمایش داده می‌شود.
    if (honeypot.value) {
      showMessage("مدارک شما ارسال شد.");
      return;
    }

    if (finalized) {
      showMessage("برای سفارش تازه، فایل‌های جدید را انتخاب کنید.", true);
      return;
    }

    if (!allEntries().length) {
      showMessage("لطفاً حداقل یک فایل انتخاب کنید.", true);
      return;
    }

    const problem = validateOrder();

    if (problem) {
      showMessage(problem, true);
      return;
    }

    // تا وقتی اتصال Supabase تنظیم نشده، چیزی ارسال نمی‌شود.
    if (!isSupabaseConfigured()) {
      showMessage(
        "ارسال آنلاین هنوز فعال نشده است. لطفاً از پیام‌رسان‌ها یا تماس تلفنی استفاده کنید.",
        true
      );
      return;
    }

    showMessage("");

    // فقط پیشرفت فایل‌ها دیده شود: تنظیمات چاپ جمع و فهرست فایل‌ها باز می‌شود
    folders.forEach(folder => {

      if (folder.print) folder.print.collapse();

      if (folder.entries.length) folder.ui.filesFold.setOpen(true);

    });

    run(async () => {

      if (!submissionId) submissionId = createSubmissionId();

      await sendPending();

      const failed = allEntries().filter(item => item.status === "error").length;

      if (failed > 0) {

        showMessage(
          `ارسال ${toFa(failed)} فایل کامل نشد. با دکمهٔ «تلاش دوباره» کنار همان فایل دوباره بفرستید.`,
          true
        );

        return;

      }

      await finalizeIfComplete();

    });

  });

  createFolder();

}
