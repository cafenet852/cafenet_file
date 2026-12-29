import { getDownloadUrl } from "./api.js";
import { ZipBuilder, crc32Update } from "./zip.js";

// حداکثر حجم کل برای ساخت ZIP در حافظه (مرورگرهایی که پوشه‌گزین ندارند)
const MAX_ZIP_BYTES = 1.5 * 1024 * 1024 * 1024;

export const supportsFolderPicker = () =>
  typeof window.showDirectoryPicker === "function";

// ---------- نام‌های امن برای فایل و پوشه ----------
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

export function safeName(name, fallback = "فایل", max = 120) {

  let result = String(name || "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "");

  if (result.length > max) result = result.slice(0, max).trim();

  if (!result || result === "." || result === "..") return fallback;

  if (RESERVED.test(result)) result = "_" + result;

  return result;

}

// اگر نام تکراری بود، (۲)، (۳) و... قبل از پسوند اضافه می‌شود
export function uniqueName(name, taken) {

  const lower = value => value.toLowerCase();

  if (!taken.has(lower(name))) return name;

  const dot = name.lastIndexOf(".");

  const base = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";

  for (let counter = 2; ; counter++) {

    const candidate = `${base} (${counter})${extension}`;

    if (!taken.has(lower(candidate))) return candidate;

  }

}

// ---------- دریافت تدریجی یک فایل ----------
async function streamFile(file, signal, onData) {

  const url = await getDownloadUrl(file);

  let response;

  try {

    response = await fetch(url, { signal });

  } catch (error) {

    if (error.name === "AbortError") throw error;

    throw new Error("اتصال برقرار نشد. اینترنت یا VPN را بررسی کنید.");

  }

  if (!response.ok) {

    throw new Error(
      response.status === 404
        ? "فایل در فضای ذخیره‌سازی پیدا نشد."
        : "دانلود انجام نشد. دوباره تلاش کنید."
    );

  }

  if (!response.body) {

    await onData(new Uint8Array(await response.arrayBuffer()));

    return;

  }

  const reader = response.body.getReader();

  for (;;) {

    let result;

    try {

      result = await reader.read();

    } catch (error) {

      if (error.name === "AbortError") throw error;

      throw new Error("دانلود نیمه‌کاره قطع شد. دوباره تلاش کنید.");

    }

    if (result.done) break;

    // خطاهای نوشتن (مثلاً پر بودن دیسک) همان‌طور که هستند بالا می‌روند
    await onData(result.value);

  }

}

function saveBlob(blob, name) {

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = name;

  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 60000);

}

const totalOf = files =>
  files.reduce((sum, file) => sum + (Number(file.size) || 0), 0);

// ---------- یک فایل ----------
export async function downloadSingle(file, { signal, onProgress }) {

  const chunks = [];

  let loaded = 0;

  const total = Number(file.size) || 0;

  await streamFile(file, signal, chunk => {

    chunks.push(chunk);

    loaded += chunk.length;

    onProgress({
      fileIndex: 1,
      fileCount: 1,
      fileName: file.original_name,
      loadedBytes: loaded,
      totalBytes: Math.max(total, loaded)
    });

  });

  const name = safeName(file.original_name, "file", 200);

  saveBlob(
    new Blob(chunks, { type: file.type || "application/octet-stream" }),
    name
  );

  return { name };

}

// ---------- همهٔ فایل‌ها در یک پوشه (یا ZIP) ----------
// groups: [{ name, files }]؛ اگر name داشته باشد، فایل‌ها داخل زیرپوشه‌ای به همان نام ذخیره می‌شوند.
// (برای سفارش‌های قدیمی که پوشه ندارند، name = null و فایل‌ها مستقیم داخل پوشهٔ مشتری می‌روند.)
export async function downloadFolder({ customerName, groups, files, signal, onProgress }) {

  const sets = groups || [{ name: null, files: files || [] }];

  const allFiles = sets.flatMap(group => group.files);

  const folderName = safeName(customerName, "مدارک", 80);

  const total = totalOf(allFiles);

  let loaded = 0;
  let fileIndex = 0;

  const report = name =>
    onProgress({
      fileIndex: Math.min(fileIndex + 1, allFiles.length),
      fileCount: allFiles.length,
      fileName: name,
      loadedBytes: loaded,
      totalBytes: Math.max(total, loaded)
    });

  // نام یکتای زیرپوشه‌ها (دو پوشهٔ هم‌نام با (۲) از هم جدا می‌شوند)
  const groupNames = new Set();

  const groupLabel = group => {

    if (!group.name) return null;

    const label = uniqueName(safeName(group.name, "پوشه", 60), groupNames);

    groupNames.add(label.toLowerCase());

    return label;

  };

  // --- حالت پوشهٔ واقعی (Chrome و Edge روی کامپیوتر) ---
  if (supportsFolderPicker()) {

    const root = await window.showDirectoryPicker({
      id: "cafenet-documents",
      mode: "readwrite"
    });

    const customerDir = await root.getDirectoryHandle(folderName, { create: true });

    for (const group of sets) {

      const label = groupLabel(group);

      const directory = label
        ? await customerDir.getDirectoryHandle(label, { create: true })
        : customerDir;

      const taken = new Set();

      try {

        for await (const [existing] of directory.entries()) {
          taken.add(existing.toLowerCase());
        }

      } catch {
        // اگر فهرست‌کردن ممکن نبود، فقط نام‌های جدید بررسی می‌شوند
      }

      for (const file of group.files) {

        const name = uniqueName(safeName(file.original_name, "file", 200), taken);

        taken.add(name.toLowerCase());

        const handle = await directory.getFileHandle(name, { create: true });
        const writable = await handle.createWritable();

        report(file.original_name);

        try {

          await streamFile(file, signal, async chunk => {

            await writable.write(chunk);

            loaded += chunk.length;

            report(file.original_name);

          });

          await writable.close();

        } catch (error) {

          // فایل نیمه‌کاره ذخیره نمی‌شود
          try { await writable.abort(); } catch { /* نادیده */ }

          throw error;

        }

        fileIndex++;

      }

    }

    return { mode: "folder", folderName, count: allFiles.length };

  }

  // --- جایگزین: یک فایل ZIP که داخلش پوشه‌ای به نام مشتری (و زیرپوشه‌ها) است ---
  if (total > MAX_ZIP_BYTES) {

    throw new Error(
      "حجم فایل‌ها برای ساخت ZIP در این مرورگر زیاد است. " +
      "برای ذخیره در پوشه از Chrome یا Edge روی کامپیوتر استفاده کنید."
    );

  }

  const zip = new ZipBuilder();

  zip.addFolder(folderName);

  for (const group of sets) {

    const label = groupLabel(group);

    const base = label ? `${folderName}/${label}` : folderName;

    if (label) zip.addFolder(base);

    const taken = new Set();

    for (const file of group.files) {

      const name = uniqueName(safeName(file.original_name, "file", 200), taken);

      taken.add(name.toLowerCase());

      const chunks = [];

      let size = 0;
      let crc = 0;

      report(file.original_name);

      await streamFile(file, signal, chunk => {

        chunks.push(chunk);

        crc = crc32Update(crc, chunk);

        size += chunk.length;
        loaded += chunk.length;

        report(file.original_name);

      });

      zip.addFile(`${base}/${name}`, chunks, size, crc);

      fileIndex++;

    }

  }

  saveBlob(zip.build(), `${folderName}.zip`);

  return { mode: "zip", folderName, count: allFiles.length };

}
