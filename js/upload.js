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

  const allowedExtensions = config.allowedExtensions || [];
  const numberFormat = new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: 1
  });

  let selectedFiles = [];
  let isSending = false;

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

    return toFa(bytes / (1024 * 1024)) + " مگابایت";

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

  // اضافه کردن فایل‌ها
  function addFiles(files) {

    const errors = [];

    for (const file of Array.from(files)) {

      const extension = getExtension(file.name);

      // بررسی فرمت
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
    showMessage(errors.join(" "), errors.length > 0);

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

  }

  // قفل کردن فرم هنگام ارسال
  function setSending(value) {

    isSending = value;

    submitButton.disabled = value;

    submitButton.textContent = value
      ? "در حال ارسال..."
      : "ارسال مدارک";

  }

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

    try {

      await submitDocuments({
        customerName,
        files: selectedFiles,
        onProgress: (current, total) => {

          showMessage(
            `در حال ارسال فایل ${toFa(current)} از ${toFa(total)}...`
          );

        }
      });

      selectedFiles = [];

      renderFiles();

      nameInput.value = "";

      showMessage("مدارک شما با موفقیت ارسال شد.");

    } catch (error) {

      showMessage(
        error.message || "ارسال انجام نشد. دوباره تلاش کنید.",
        true
      );

    } finally {

      setSending(false);

    }

  });

}
