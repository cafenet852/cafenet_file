import {
  createSubmissionId,
  finalizeSubmission,
  isSupabaseConfigured,
  uploadFile
} from "./supabase.js";

// ساخت عنصر DOM بدون innerHTML (نام فایل‌ها هرگز به‌عنوان HTML تفسیر نمی‌شود)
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

export function initializeUpload({ config, print }) {

  const form = document.querySelector("#uploadForm");
  const input = document.querySelector("#fileInput");
  const dropZone = document.querySelector("#dropZone");
  const fileList = document.querySelector("#fileList");
  const message = document.querySelector("#formMessage");
  const nameInput = document.querySelector("#customerName");
  const honeypot = document.querySelector("#website");
  const submitButton = document.querySelector("#submitButton");

  const statSelected = document.querySelector("#statSelected");
  const statSize = document.querySelector("#statSize");
  const statSent = document.querySelector("#statSent");

  const allowedExtensions = config.allowedExtensions || [];
  const blockedExtensions = config.blockedExtensions || [];

  const numberFormat = new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: 1
  });

  // هر آیتم: { id, file, status, loaded, error, stored, dom }
  // status: idle | queued | uploading | done | error
  let entries = [];
  let nextId = 1;

  let submissionId = null;
  let busy = false;
  let finalized = false;

  input.multiple = config.multiple !== false;

  // محدود کردن پنجرهٔ انتخاب فایل (فقط وقتی فهرست مجاز مشخص شده باشد)
  if (allowedExtensions.length > 0) {
    input.accept = allowedExtensions.map(ext => "." + ext).join(",");
  }

  // ---------- ابزارها ----------
  const toFa = value => numberFormat.format(value);

  function formatSize(bytes) {

    if (bytes < 1024) return toFa(bytes) + " بایت";

    if (bytes < 1024 * 1024) return toFa(bytes / 1024) + " کیلوبایت";

    if (bytes < 1024 * 1024 * 1024) {
      return toFa(bytes / (1024 * 1024)) + " مگابایت";
    }

    return toFa(bytes / (1024 * 1024 * 1024)) + " گیگابایت";

  }

  function showMessage(text, error = false) {

    message.textContent = text;

    message.classList.toggle("error", error);

  }

  function getExtension(name) {

    return name.includes(".")
      ? name.split(".").pop().toLowerCase()
      : "";

  }

  // ---------- اطلاعات بالای کادر ----------
  function renderStats() {

    const totalBytes = entries.reduce((sum, item) => sum + item.file.size, 0);

    statSelected.textContent =
      toFa(entries.length) + " از " + toFa(config.maxFiles);

    statSize.textContent =
      (entries.length ? formatSize(totalBytes) : "۰") +
      (config.maxTotalSizeMB
        ? " از " + toFa(config.maxTotalSizeMB) + " مگابایت"
        : "");

    const started = entries.some(item => item.status !== "idle");

    statSent.textContent = started
      ? toFa(entries.filter(item => item.status === "done").length) +
        " از " + toFa(entries.length)
      : "—";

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
          el("span", { class: "file-name" }, entry.file.name),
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

  function renderFiles() {

    fileList.replaceChildren(...entries.map(buildRow));

    renderStats();

  }

  // ---------- افزودن فایل ----------
  function addFiles(files) {

    if (busy) return;

    // با انتخاب فایل جدید بعد از یک ارسال موفق، سفارش تازه شروع می‌شود
    if (finalized) {
      entries = [];
      finalized = false;
      submissionId = null;
      showMessage("");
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

      const duplicate = entries.some(item =>
        item.file.name === file.name &&
        item.file.size === file.size &&
        item.file.lastModified === file.lastModified
      );

      if (duplicate) continue;

      if (config.maxTotalSizeMB) {

        const currentTotal = entries.reduce((sum, item) => sum + item.file.size, 0);

        if (currentTotal + file.size > config.maxTotalSizeMB * 1024 * 1024) {
          errors.push(
            `با افزودن ${file.name}، مجموع حجم از ${toFa(config.maxTotalSizeMB)} مگابایت بیشتر می‌شود.`
          );
          continue;
        }

      }

      if (entries.length >= config.maxFiles) {
        errors.push(`حداکثر ${toFa(config.maxFiles)} فایل می‌توانید انتخاب کنید.`);
        break;
      }

      entries.push({
        id: nextId++,
        file,
        status: "idle",
        loaded: 0,
        error: "",
        stored: null,
        dom: null
      });

    }

    renderFiles();

    // اگر خطاها زیاد بود، فقط سه مورد اول و تعداد بقیه نمایش داده می‌شود
    const shown = errors.slice(0, 3);

    if (errors.length > 3) {
      shown.push(`و ${toFa(errors.length - 3)} مورد دیگر.`);
    }

    showMessage(shown.join(" "), errors.length > 0);

  }

  // ---------- قفل شدن هنگام ارسال ----------
  function setBusy(value) {

    busy = value;

    form.classList.toggle("is-sending", value);

    nameInput.disabled = value;

    submitButton.disabled = value;

    submitButton.textContent = value ? "در حال ارسال..." : "ارسال مدارک";

    if (print) print.setDisabled(value);

    entries.forEach(applyRow);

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
  async function uploadEntry(entry) {

    entry.status = "uploading";
    entry.loaded = 0;
    entry.error = "";

    applyRow(entry);
    renderStats();

    try {

      entry.stored = await uploadFile({
        submissionId,
        file: entry.file,
        index: entries.indexOf(entry),
        onProgress: loaded => {
          entry.loaded = loaded;
          applyRow(entry);
        }
      });

      entry.status = "done";
      entry.loaded = entry.file.size;

    } catch (error) {

      entry.status = "error";
      entry.error = error.message || "ارسال انجام نشد.";

    }

    applyRow(entry);
    renderStats();

  }

  async function sendPending() {

    const pending = entries.filter(
      item => item.status === "idle" || item.status === "error"
    );

    pending.forEach(item => {
      item.status = "queued";
      item.error = "";
      applyRow(item);
    });

    renderStats();

    for (const item of pending) {
      await uploadEntry(item);
    }

  }

  // ---------- ثبت نهایی (وقتی همهٔ فایل‌ها ارسال شده‌اند) ----------
  function validateOrder() {

    if (!nameInput.value.trim()) {
      nameInput.focus();
      return "لطفاً نام و نام خانوادگی را وارد کنید.";
    }

    const problem = print ? print.validate() : "";

    // اگر مشکل در تنظیمات چاپ است، کادر بسته‌شده باز می‌شود تا کاربر آن را ببیند
    if (problem && print) print.reveal();

    return problem;

  }

  async function finalizeIfComplete() {

    if (!entries.length || entries.some(item => item.status !== "done")) {
      return false;
    }

    const problem = validateOrder();

    if (problem) {
      showMessage(problem, true);
      return false;
    }

    await finalizeSubmission({
      submissionId,
      customerName: nameInput.value.trim(),
      stored: entries.map(item => item.stored),
      printOptions: print ? print.getValues() : null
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

  input.addEventListener("change", event => {

    addFiles(event.target.files);

    // امکان انتخاب دوبارهٔ همان فایل
    input.value = "";

  });

  // اگر فایل بیرون از کادر رها شود، مرورگر آن را باز نکند
  ["dragover", "drop"].forEach(eventName => {
    window.addEventListener(eventName, event => event.preventDefault());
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
    addFiles(event.dataTransfer.files);
  });

  // حذف فایل و تلاش دوباره (روی ردیف هر فایل)
  fileList.addEventListener("click", event => {

    const button = event.target.closest("[data-action]");

    if (!button || busy) return;

    const row = button.closest("[data-id]");

    const entry = entries.find(item => String(item.id) === row.dataset.id);

    if (!entry) return;

    if (button.dataset.action === "remove") {

      if (entry.status !== "idle" && entry.status !== "error") return;

      entries = entries.filter(item => item !== entry);

      if (!entries.length) submissionId = null;

      renderFiles();

      showMessage("");

      return;

    }

    if (button.dataset.action === "retry") {

      showMessage("");

      run(async () => {

        await uploadEntry(entry);

        // اگر با این تلاش همهٔ فایل‌ها ارسال شدند، سفارش خودکار ثبت می‌شود
        if (entries.every(item => item.status === "done")) {
          await finalizeIfComplete();
        }

      });

    }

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

    if (!entries.length) {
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

    run(async () => {

      if (!submissionId) submissionId = createSubmissionId();

      await sendPending();

      const failed = entries.filter(item => item.status === "error").length;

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

  renderStats();

}
