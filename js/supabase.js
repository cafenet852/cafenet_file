/*
  اتصال به Supabase (بدون نیاز به کتابخانه؛ فقط با fetch)

  1) در پنل Supabase مقادیر Project URL و anon public key را اینجا بگذارید.
  2) جدول و bucket را طبق README.md بسازید.

  نکته امنیتی:
  کلید service_role را هرگز در کد سمت مرورگر قرار ندهید.
  کلید anon عمومی است؛ امنیت واقعی با سیاست‌های RLS و Storage انجام می‌شود.
*/

const SUPABASE_URL = "https://bgfupjaxoszuaoligovx.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_5dictUr1FcJp1M9w-h9YTw_p8xQsC4x";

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

// سربرگ‌های احراز هویت
// کلید قدیمی (anon) یک JWT است و باید در Authorization هم ارسال شود.
// کلید جدید (sb_publishable_...) JWT نیست و فقط در apikey فرستاده می‌شود.
function buildAuthHeaders(key) {

  const headers = { apikey: key };

  if (key.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${key}`;
  }

  return headers;

}

// شناسهٔ یکتا برای هر سفارش؛ همهٔ فایل‌های یک سفارش داخل پوشه‌ای به همین نام ذخیره می‌شوند
export function createSubmissionId() {

  return createId();

}

/*
  ارسال یک فایل (با تا ۲ بار تلاش مجدد خودکار برای قطعی اتصال).
  onProgress(loadedBytes) برای هر تغییر پیشرفت صدا زده می‌شود.
  خروجی: اطلاعات فایل ذخیره‌شده برای ثبت نهایی سفارش.
*/
export async function uploadFile({ submissionId, file, index, onProgress }) {

  const { url, key } = getSupabaseConfig();

  const authHeaders = buildAuthHeaders(key);

  const extension = getExtension(file.name);

  const contentType =
    file.type || MIME_BY_EXTENSION[extension] || "application/octet-stream";

  // هر تلاش مسیر تازه می‌گیرد تا با فایل نیمه‌ذخیره‌شدهٔ تلاش قبلی تداخل نکند
  const makePath = () =>
    `${submissionId}/${String(index + 1).padStart(2, "0")}-` +
    `${createId().slice(0, 8)}${extension ? "." + extension : ""}`;

  let path = "";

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
      onProgress
    };

  });

  return {
    original_name: file.name,
    path,
    size: file.size,
    type: contentType
  };

}

/*
  ثبت نهایی سفارش (بعد از ارسال موفق همهٔ فایل‌ها):
  نام مشتری و پوشه‌ها (هر پوشه با تنظیمات چاپ و فایل‌های خودش) در جدول ذخیره می‌شود.
  فهرست تخت فایل‌ها هم برای آمار داشبورد در ستون files نگه داشته می‌شود.
*/
export async function finalizeSubmission({
  submissionId,
  customerName,
  folders
}) {

  const flatFiles = folders.flatMap(folder =>
    folder.files.map(file => ({ ...file, folder: folder.name }))
  );

  const { url, key } = getSupabaseConfig();

  const authHeaders = buildAuthHeaders(key);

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
          files: flatFiles,
          folders,
          print_options: null
        })
      }
    );

  } catch {

    throw new Error(describeError(0));

  }

  if (!response.ok) {

    let serverMessage = "";

    try {
      const body = await response.json();
      serverMessage = String(body.message || body.error || "").slice(0, 160);
    } catch {
      // پاسخ JSON نبود
    }

    throw new Error(describeError(response.status, serverMessage));

  }

  return submissionId;

}
