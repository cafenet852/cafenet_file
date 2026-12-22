/*
  اتصال به Supabase (بدون نیاز به کتابخانه؛ فقط با fetch)

  1) در پنل Supabase مقادیر Project URL و anon public key را اینجا بگذارید.
  2) جدول و bucket را طبق README.md بسازید.

  نکته امنیتی:
  کلید service_role را هرگز در کد سمت مرورگر قرار ندهید.
  کلید anon عمومی است؛ امنیت واقعی با سیاست‌های RLS و Storage انجام می‌شود.
*/

const SUPABASE_URL = "https://adzpvcwjpofryatyyumk.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_TRg94TGF5kp0wUmBQYv0VA_J3mkvqyC";

// نام bucket خصوصی برای فایل‌ها و جدول ثبت درخواست‌ها
export const STORAGE_BUCKET = "documents";
export const SUBMISSIONS_TABLE = "submissions";

// نوع فایل بر اساس پسوند (وقتی مرورگر نوع فایل را اعلام نمی‌کند)
const MIME_BY_EXTENSION = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  tif: "image/tiff",
  tiff: "image/tiff",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  zip: "application/zip"
};

export function isSupabaseConfigured() {

  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

}

export function getSupabaseConfig() {

  if (!isSupabaseConfigured()) {

    throw new Error(
      "تنظیمات Supabase هنوز وارد نشده است."
    );

  }

  return {
    url: SUPABASE_URL.replace(/\/+$/, ""),
    key: SUPABASE_ANON_KEY
  };

}

// شناسه تصادفی (UUID)
function createId() {

  if (globalThis.crypto && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0"));

  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join("")
  ].join("-");

}

function getExtension(name) {

  const extension = name.includes(".")
    ? name.split(".").pop().toLowerCase()
    : "";

  // فقط حروف و عدد، برای امن بودن مسیر ذخیره‌سازی
  return extension.replace(/[^a-z0-9]/g, "").slice(0, 8);

}

function describeError(status, serverMessage = "") {

  // کد و پیام سرور برای تشخیص علت، کنار متن فارسی نمایش داده می‌شود
  const detail = status
    ? ` (خطای ${status}${serverMessage ? ": " + serverMessage : ""})`
    : "";

  if (status === 401 || status === 403) {
    return "دسترسی ارسال فایل مجاز نیست. لطفاً با کافی‌نت تماس بگیرید." + detail;
  }

  if (status === 413) {
    return "حجم فایل برای سرور زیاد است." + detail;
  }

  if (status === 415) {
    return "فرمت یکی از فایل‌ها پذیرفته نشد." + detail;
  }

  if (status === 0) {
    return "ارسال انجام نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.";
  }

  return "ارسال انجام نشد." + detail;

}

// ارسال یک فایل با XMLHttpRequest تا درصد پیشرفت واقعی در دسترس باشد
// (fetch پیشرفت ارسال را گزارش نمی‌دهد)
function uploadWithProgress({ url, headers, body, onProgress }) {

  return new Promise((resolve, reject) => {

    const request = new XMLHttpRequest();

    const fail = (status, serverMessage = "") => {
      const error = new Error(describeError(status, serverMessage));
      error.status = status;
      reject(error);
    };

    // پیام متنی سرور از پاسخ JSON (در صورت وجود)
    const readServerMessage = () => {

      try {

        const body = JSON.parse(request.responseText);

        return String(body.message || body.error || "").slice(0, 160);

      } catch {

        return "";

      }

    };

    request.open("POST", url);

    Object.entries(headers).forEach(([name, value]) =>
      request.setRequestHeader(name, value)
    );

    request.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(event.loaded);
    };

    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        resolve();
      } else {
        fail(request.status, readServerMessage());
      }
    };

    request.onerror = () => fail(0);
    request.ontimeout = () => fail(0);
    request.onabort = () => fail(0);

    request.send(body);

  });

}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// تا ۲ بار تلاش مجدد فقط برای قطعی اتصال یا خطای سرور
async function uploadWithRetry(buildOptions, retries = 2) {

  for (let attempt = 0; ; attempt++) {

    // هر تلاش مسیر تازه می‌گیرد تا با فایل نیمه‌ذخیره‌شدهٔ تلاش قبلی تداخل نکند
    const options = buildOptions();

    try {

      return await uploadWithProgress(options);

    } catch (error) {

      const retryable = error.status === 0 || error.status >= 500;

      if (!retryable || attempt >= retries) throw error;

      options.onProgress(0);

      await wait(1500 * (attempt + 1));

    }

  }

}

/*
  ارسال مدارک:
  فایل‌ها با نام تصادفی داخل پوشه‌ای به نام شناسه درخواست ذخیره می‌شوند
  و در پایان، نام مشتری و فهرست فایل‌ها در جدول ثبت می‌شود.

  onProgress({ fileIndex, fileCount, completedFiles,
               loadedBytes, totalBytes, fileName })
  برای هر تغییر در پیشرفت صدا زده می‌شود.
*/
export async function submitDocuments({ customerName, files, onProgress }) {

  const { url, key } = getSupabaseConfig();

  const submissionId = createId();

  // کلید قدیمی (anon) یک JWT است و باید در Authorization هم ارسال شود.
  // کلید جدید (sb_publishable_...) JWT نیست و فقط در apikey فرستاده می‌شود.
  const authHeaders = { apikey: key };

  if (key.startsWith("eyJ")) {
    authHeaders.Authorization = `Bearer ${key}`;
  }

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);

  let doneBytes = 0;

  const stored = [];

  const report = (index, loaded, completedFiles) => {

    if (!onProgress) return;

    onProgress({
      fileIndex: index + 1,
      fileCount: files.length,
      completedFiles,
      loadedBytes: Math.min(doneBytes + loaded, totalBytes),
      totalBytes,
      fileName: files[index].name
    });

  };

  for (let index = 0; index < files.length; index++) {

    const file = files[index];

    const extension = getExtension(file.name);

    const makePath = () =>
      `${submissionId}/${String(index + 1).padStart(2, "0")}-` +
      `${createId().slice(0, 8)}${extension ? "." + extension : ""}`;

    let path = "";

    const contentType =
      file.type || MIME_BY_EXTENSION[extension] || "application/octet-stream";

    report(index, 0, index);

    await uploadWithRetry(() => {

      path = makePath();

      return {
        url: `${url}/storage/v1/object/${STORAGE_BUCKET}/${path}`,
        headers: {
          ...authHeaders,
          "Content-Type": contentType,
          "x-upsert": "false"
        },
        body: file,
        onProgress: loaded => report(index, loaded, index)
      };

    });

    doneBytes += file.size;

    report(index, 0, index + 1);

    stored.push({
      original_name: file.name,
      path,
      size: file.size,
      type: contentType
    });

  }

  let response;

  try {

    response = await fetch(
      `${url}/rest/v1/${SUBMISSIONS_TABLE}`,
      {
        method: "POST",
        headers: {
          ...authHeaders,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify({
          id: submissionId,
          customer_name: customerName.slice(0, 100),
          files: stored
        })
      }
    );

  } catch {

    throw new Error(describeError(0));

  }

  if (!response.ok) {
    throw new Error(describeError(response.status));
  }

  return submissionId;

}
