import {
  isSupabaseConfigured,
  submitDocuments
} from "./supabase.js";

export function initializeUpload({ config }) {

  const form = document.querySelector("#uploadForm");
  const input = document.querySelector("#fileInput");
  const dropZone = document.querySelector("#dropZone");
  const fileList = document.querySelector("#fileList");
  const message = document.querySelector("#formMessage");
  const nameInput = document.querySelector("#customerName");
  const honeypot = document.querySelector("#website");
  const submitButton = document.querySelector("#submitButton");

  const uploadCard = form.closest(".upload-card");
  const statusPanel = document.querySelector("#uploadStatus");
  const statSelected = document.querySelector("#statSelected");
  const statSize = document.querySelector("#statSize");
  const statSent = document.querySelector("#statSent");
  const progress = document.querySelector("#progress");
  const progressLabel = document.querySelector("#progressLabel");
  const progressPercent = document.querySelector("#progressPercent");
  const progressTrack = document.querySelector("#progressTrack");
  const progressFill = document.querySelector("#progressFill");
  const progressDetail = document.querySelector("#progressDetail");

  const allowedExtensions = config.allowedExtensions || [];
  const blockedExtensions = config.blockedExtensions || [];
  const numberFormat = new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: 1
  });

  let selectedFiles = [];
  let isSending = false;

  // نتیجهٔ آخرین ارسال برای نمایش در بالای کادر
  let sentInfo = null;

  input.multiple = config.multiple !== false;

  // محدود کردن پنجرهٔ انتخاب فایل به فرمت‌های مجاز
  if (allowedExtensions.length > 0) {
    input.accept = allowedExtensions.map(ext => "." + ext).join(",");
  }

  // تبدیل عدد به رقم فارسی
  function toFa(value) {

    return numberFormat.format(value);

  }

  // تبدیل حجم فایل به واحد قابل خواندن
  function formatSize(bytes) {

    if (bytes < 1024) {
      return toFa(bytes) + " بایت";
    }

    if (bytes < 1024 * 1024) {
      return toFa(bytes / 1024) + " کیلوبایت";
    }

    if (bytes < 1024 * 1024 * 1024) {
      return toFa(bytes / (1024 * 1024)) + " مگابایت";
    }

    return toFa(bytes / (1024 * 1024 * 1024)) + " گیگابایت";

  }

  // نمایش پیام به کاربر
  function showMessage(text, error = false) {

    message.textContent = text;

    message.classList.toggle("error", error);

  }

  // جلوگیری از تزریق HTML در نام فایل
  function escapeHtml(value) {

    return value.replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);

  }

  function getExtension(name) {

    return name.includes(".")
      ? name.split(".").pop().toLowerCase()
      : "";

  }

  // ---------- اطلاعات بالای کادر ----------
  function renderStats() {

    const totalBytes = selectedFiles.reduce((sum, file) => sum + file.size, 0);

    statSelected.textContent =
      toFa(selectedFiles.length) + " از " + toFa(config.maxFiles);

    // اگر سقف مجموع تعریف شده باشد، «از ...» هم نمایش داده می‌شود
    statSize.textContent =
      (selectedFiles.length ? formatSize(totalBytes) : "۰") +
      (config.maxTotalSizeMB
        ? " از " + toFa(config.maxTotalSizeMB) + " مگابایت"
        : "");

    statSent.textContent = sentInfo
      ? toFa(sentInfo.done) + " از " + toFa(sentInfo.total)
      : "—";

  }

  // ---------- نوار پیشرفت ----------
  function setProgress({ percent, label, detail, state }) {

    const value = Math.max(0, Math.min(100, Math.round(percent)));

    progress.hidden = false;

    progress.classList.toggle("is-active", state === "active");
    progress.classList.toggle("is-done", state === "done");
    progress.classList.toggle("is-error", state === "error");

    progressFill.style.width = value + "%";

    progressTrack.setAttribute("aria-valuenow", String(value));

    progressLabel.textContent = label;
    progressPercent.textContent = toFa(value) + "٪";
    progressDetail.textContent = detail || "";

  }

  function hideProgress() {

    progress.hidden = true;

    progress.classList.remove("is-active", "is-done", "is-error");

    progressFill.style.width = "0%";

  }

  // اضافه کردن فایل‌ها
  function addFiles(files) {

    const errors = [];

    // با انتخاب فایل جدید، نتیجهٔ ارسال قبلی پاک می‌شود
    if (sentInfo || !progress.hidden) {
      sentInfo = null;
      hideProgress();
    }

    for (const file of Array.from(files)) {

      const extension = getExtension(file.name);

      // فایل‌های اجرایی و اسکریپت به دلایل امنیتی پذیرفته نمی‌شوند
      if (blockedExtensions.includes(extension)) {

        errors.push(
          `ارسال فایل ${file.name} به دلایل امنیتی مجاز نیست.`
        );

        continue;

      }

      // بررسی فرمت (فقط وقتی فهرست مجاز مشخص شده باشد)
      if (
        allowedExtensions.length > 0 &&
        !allowedExtensions.includes(extension)
      ) {

        errors.push(`فرمت فایل ${file.name} مجاز نیست.`);

        continue;

      }

      // بررسی حجم
      if (file.size > config.maxFileSizeMB * 1024 * 1024) {

        errors.push(
          `حجم فایل ${file.name} بیشتر از ${toFa(config.maxFileSizeMB)} مگابایت است.`
        );

        continue;

      }

      // جلوگیری از انتخاب تکراری
      const duplicate = selectedFiles.some(item =>
        item.name === file.name &&
        item.size === file.size &&
        item.lastModified === file.lastModified
      );

      if (duplicate) continue;

      // بررسی مجموع حجم همهٔ فایل‌های این ارسال
      const currentTotal = selectedFiles.reduce(
        (sum, item) => sum + item.size,
        0
      );

      if (
        config.maxTotalSizeMB &&
        currentTotal + file.size > config.maxTotalSizeMB * 1024 * 1024
      ) {

        errors.push(
          `با افزودن ${file.name}، مجموع حجم از ${toFa(config.maxTotalSizeMB)} مگابایت بیشتر می‌شود.`
        );

        continue;

      }

      // بررسی تعداد
      if (selectedFiles.length >= config.maxFiles) {

        errors.push(
          `حداکثر ${toFa(config.maxFiles)} فایل می‌توانید انتخاب کنید.`
        );

        break;

      }

      selectedFiles.push(file);

    }

    renderFiles();

    // با هر انتخاب جدید، پیام قبلی پاک می‌شود
    // اگر خطاها زیاد بود، فقط سه مورد اول و تعداد بقیه نمایش داده می‌شود
    const shown = errors.slice(0, 3);

    if (errors.length > 3) {
      shown.push(`و ${toFa(errors.length - 3)} مورد دیگر.`);
    }

    showMessage(shown.join(" "), errors.length > 0);

  }

  // نمایش فهرست فایل‌ها
  function renderFiles() {

    fileList.innerHTML = selectedFiles.map((file, index) => {

      const extension = file.name.includes(".")
        ? file.name.split(".").pop().toUpperCase()
        : "FILE";

      return `

        <div class="file-row">

          <span class="file-type">
            ${escapeHtml(extension.slice(0, 5))}
          </span>

          <div class="file-info">

            <span class="file-name">
              ${escapeHtml(file.name)}
            </span>

            <span class="file-meta">
              فرمت: ${escapeHtml(extension)}
              ·
              حجم: ${formatSize(file.size)}
            </span>

          </div>

          <button
            class="remove-file"
            type="button"
            data-index="${index}"
            aria-label="حذف فایل ${escapeHtml(file.name)}"
          >
            ×
          </button>

        </div>

      `;

    }).join("");

    renderStats();

  }

  // قفل کردن فرم هنگام ارسال
  function setSending(value) {

    isSending = value;

    uploadCard.classList.toggle("is-sending", value);

    nameInput.disabled = value;

    submitButton.disabled = value;

    submitButton.textContent = value
      ? "در حال ارسال..."
      : "ارسال مدارک";

  }

  // هشدار هنگام بستن صفحه در حین ارسال
  window.addEventListener("beforeunload", event => {

    if (isSending) {
      event.preventDefault();
      event.returnValue = "";
    }

  });

  renderStats();

  // انتخاب فایل از دستگاه
  input.addEventListener("change", event => {

    if (isSending) return;

    addFiles(event.target.files);

    // امکان انتخاب دوباره همان فایل
    input.value = "";

  });

  // حذف فایل
  fileList.addEventListener("click", event => {

    if (isSending) return;

    const button = event.target.closest("[data-index]");

    if (!button) return;

    const index = Number(button.dataset.index);

    selectedFiles.splice(index, 1);

    renderFiles();

    showMessage("");

  });

  // اگر فایل بیرون از کادر رها شود، مرورگر آن را باز نکند
  ["dragover", "drop"].forEach(eventName => {

    window.addEventListener(eventName, event => {

      event.preventDefault();

    });

  });

  // حالت کشیدن فایل روی کادر
  ["dragenter", "dragover"].forEach(eventName => {

    dropZone.addEventListener(eventName, event => {

      event.preventDefault();

      dropZone.classList.add("is-dragging");

    });

  });

  // خروج یا رها کردن فایل
  ["dragleave", "drop"].forEach(eventName => {

    dropZone.addEventListener(eventName, event => {

      event.preventDefault();

      dropZone.classList.remove("is-dragging");

    });

  });

  // دریافت فایل‌های رهاشده
  dropZone.addEventListener("drop", event => {

    if (isSending) return;

    addFiles(event.dataTransfer.files);

  });

  // ارسال فرم
  form.addEventListener("submit", async event => {

    event.preventDefault();

    if (isSending) return;

    // ربات‌ها فیلد مخفی را پر می‌کنند؛ بدون ارسال، موفقیت نمایش داده می‌شود.
    if (honeypot.value) {

      showMessage("مدارک شما ارسال شد.");

      return;

    }

    const customerName = nameInput.value.trim();

    if (!customerName) {

      showMessage(
        "لطفاً نام و نام خانوادگی را وارد کنید.",
        true
      );

      nameInput.focus();

      return;

    }

    if (!selectedFiles.length) {

      showMessage(
        "لطفاً حداقل یک فایل انتخاب کنید.",
        true
      );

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

    setSending(true);

    const total = selectedFiles.length;

    sentInfo = { done: 0, total };

    renderStats();

    setProgress({
      percent: 0,
      label: "در حال آماده‌سازی ارسال...",
      detail: "",
      state: "active"
    });

    statusPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });

    showMessage("");

    try {

      await submitDocuments({
        customerName,
        files: selectedFiles,
        onProgress: info => {

          sentInfo = { done: info.completedFiles, total: info.fileCount };

          renderStats();

          // تا پایان ثبت نهایی، حداکثر ۹۹٪ نشان داده می‌شود
          const percent = info.totalBytes
            ? Math.min(99, (info.loadedBytes / info.totalBytes) * 100)
            : 0;

          setProgress({
            percent,
            label:
              "در حال ارسال فایل " + toFa(info.fileIndex) +
              " از " + toFa(info.fileCount),
            detail:
              info.fileName + " · " +
              formatSize(info.loadedBytes) + " از " +
              formatSize(info.totalBytes),
            state: "active"
          });

        }
      });

      sentInfo = { done: total, total };

      setProgress({
        percent: 100,
        label: "همهٔ فایل‌ها ارسال شد",
        detail: "مدارک شما با موفقیت ثبت شد.",
        state: "done"
      });

      selectedFiles = [];

      nameInput.value = "";

      renderFiles();

      showMessage("مدارک شما با موفقیت ارسال شد.");

    } catch (error) {

      progress.classList.remove("is-active");
      progress.classList.add("is-error");

      progressLabel.textContent = "ارسال کامل نشد";
      progressDetail.textContent = "فایل‌های انتخاب‌شده حفظ شده‌اند؛ دوباره تلاش کنید.";

      showMessage(
        error.message || "ارسال انجام نشد. دوباره تلاش کنید.",
        true
      );

    } finally {

      setSending(false);

    }

  });

}
