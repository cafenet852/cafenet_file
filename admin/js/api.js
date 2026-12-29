import {
  SUPABASE_URL,
  SUPABASE_KEY,
  BUCKET,
  SIGNED_URL_SECONDS
} from "./config.js";

// کلاینت Supabase (کتابخانهٔ محلی در vendor/supabase.js بارگذاری می‌شود)
export const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false
  }
});

// تبدیل خطاهای فنی به پیام فارسی
function apiError(error, fallback = "خطایی رخ داد. دوباره تلاش کنید.") {

  const text = String((error && error.message) || "");

  let message = fallback;
  let code = "unknown";

  if (/not allowed|permission denied|row-level security/i.test(text) ||
      (error && (error.code === "42501" || error.status === 403))) {
    message = "دسترسی لازم برای این کار را ندارید.";
    code = "forbidden";
  } else if (/failed to fetch|network|load failed/i.test(text)) {
    message = "اتصال برقرار نشد. اینترنت یا VPN را بررسی کنید.";
    code = "network";
  }

  const result = new Error(message);
  result.code = code;

  return result;

}

// ---------- آمار ----------
export async function getStats() {

  const { data, error } = await client.rpc("admin_stats");

  if (error) throw apiError(error);

  return data;

}

// ---------- فهرست درخواست‌ها ----------
export async function listRequests({
  search = "",
  status = "",
  page = 1,
  pageSize = 20
} = {}) {

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = client
    .from("submissions")
    .select("id, customer_name, files, folders, status, note, print_options, created_at", {
      count: "exact"
    });

  if (status) query = query.eq("status", status);

  const term = search.trim();

  if (term) {
    // خنثی کردن نمادهای ویژهٔ جستجو
    const safe = term.replace(/[\\%_]/g, "\\$&");
    query = query.ilike("customer_name", "%" + safe + "%");
  }

  query = query.order("created_at", { ascending: false }).range(from, to);

  const { data, count, error } = await query;

  if (error) throw apiError(error);

  return { rows: data || [], count: count || 0 };

}

// ---------- تغییر وضعیت و یادداشت ----------
export async function updateRequest(id, patch) {

  const { data, error } = await client
    .from("submissions")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id, status, note");

  if (error) throw apiError(error);

  // اگر سیاست دسترسی اجازه ندهد، خطا نمی‌آید ولی هیچ ردیفی تغییر نمی‌کند
  if (!data || data.length === 0) {
    throw apiError({ code: "42501" });
  }

  return data[0];

}

// ---------- حذف درخواست و فایل‌هایش ----------
export async function deleteRequest(request) {

  const paths = (request.files || []).map(file => file.path);

  if (paths.length) {

    const { data, error } = await client.storage.from(BUCKET).remove(paths);

    if (error) throw apiError(error);

    if (!data || data.length < paths.length) {
      throw apiError({ code: "42501" });
    }

  }

  const { data, error } = await client
    .from("submissions")
    .delete()
    .eq("id", request.id)
    .select("id");

  if (error) throw apiError(error);

  if (!data || data.length === 0) {
    throw apiError({ code: "42501" });
  }

}

// ---------- لینک دانلود کوتاه‌مدت ----------
// این لینک فقط هنگام شروع درخواست بررسی می‌شود؛ دانلودهای طولانی قطع نمی‌شوند.
export async function getDownloadUrl(file) {

  const { data, error } = await client.storage
    .from(BUCKET)
    .createSignedUrl(file.path, SIGNED_URL_SECONDS);

  if (error || !data) throw apiError(error, "ساخت لینک دانلود انجام نشد.");

  return data.signedUrl;

}
