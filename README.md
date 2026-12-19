# صفحهٔ ارتباط و ارسال مدارک — کافی‌نت البرز

یک صفحهٔ ایستا (HTML + CSS + JavaScript) با پیام‌رسان‌ها، فرم بارگذاری مدارک و اطلاعات تماس.
همهٔ متن‌ها، لینک‌ها و محدودیت‌های بارگذاری در `js/config.js` تنظیم می‌شوند.

## اجرا روی کامپیوتر

چون از ماژول‌های ES استفاده شده، باز کردن مستقیم `index.html` (با `file://`) کار نمی‌کند. یک سرور ساده اجرا کنید:

```bash
cd web-sending
python -m http.server 8000
# سپس باز کنید: http://localhost:8000
```

## ساختار

```
index.html          ساختار صفحه
css/style.css       ظاهر صفحه (متغیرهای رنگ در بالای فایل)
js/config.js        همهٔ تنظیمات قابل ویرایش
js/main.js          نمایش پیام‌رسان‌ها، تماس‌ها و تنظیمات
js/upload.js        انتخاب فایل، بررسی‌ها و ارسال فرم
js/supabase.js      اتصال به Supabase (آدرس و کلید را اینجا بگذارید)
assets/fonts/       فونت وزیرمتن (محلی، مجوز OFL)
assets/images/      لوگو و آیکن پیام‌رسان‌ها (WebP)
```

## فعال‌سازی ارسال مدارک با Supabase

بدون این مرحله، دکمهٔ «ارسال مدارک» پیام «ارسال آنلاین هنوز فعال نشده است» را نشان می‌دهد.

1. در Supabase یک پروژه بسازید.
2. در **SQL Editor** این دستورها را اجرا کنید:

```sql
-- جدول ثبت درخواست‌ها
create table public.submissions (
  id uuid primary key,
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  files jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.submissions enable row level security;

-- بازدیدکننده فقط می‌تواند ثبت کند؛ نمی‌تواند بخواند، تغییر دهد یا حذف کند
create policy "anon can insert submissions"
  on public.submissions for insert to anon
  with check (true);

-- bucket خصوصی، با سقف ۲۰ مگابایت و فرمت‌های مجاز
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents', 'documents', false, 20971520,
  array[
    'application/pdf',
    'image/jpeg', 'image/png', 'image/webp',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'application/zip'
  ]
)
on conflict (id) do nothing;

-- بازدیدکننده فقط می‌تواند فایل بفرستد (نه دیدن یا حذف)
create policy "anon can upload documents"
  on storage.objects for insert to anon
  with check (bucket_id = 'documents');
```

3. در **Project Settings → API** مقدار `Project URL` و کلید `anon public` را در `js/supabase.js` بگذارید.
   کلید `service_role` را هرگز در این پروژه قرار ندهید.
4. مدارک را از داخل پنل Supabase (Storage و Table Editor) ببینید. نام مشتری در جدول `submissions` و نام اصلی فایل‌ها در ستون `files` است.

### نکات امنیتی و حریم خصوصی

- bucket باید **خصوصی** بماند؛ فایل‌ها با نام تصادفی ذخیره می‌شوند.
- بازدیدکننده‌ها فقط اجازهٔ ارسال دارند. مشاهده و حذف فقط از پنل مدیریت ممکن است.
- مدارک اشخاص حساس‌اند؛ برای حذف دوره‌ای فایل‌های قدیمی (مثلاً بعد از ۳۰ روز) برنامه داشته باشید.
- بررسی فرمت و حجم در مرورگر فقط برای راحتی کاربر است. محدودیت واقعی همان تنظیمات bucket است.
- اگر ارسال هرزنامه شروع شد، یک CAPTCHA (مثل Cloudflare Turnstile) اضافه کنید.
- پیش از انتشار، در شبکه‌های مختلف داخل ایران بررسی کنید که دامنهٔ Supabase در دسترس باشد.

## تغییر ظاهر و محتوا

- رنگ‌ها در بالای `css/style.css` (بخش `:root`) تعریف شده‌اند.
- متن‌ها (عنوان، توضیح بالای صفحه، پایین صفحه) در `js/config.js` هستند.
- هر پیام‌رسان یک `accent` (رنگ نوار بالای کارت) و یک `description` (متن زیر نام) دارد. برای نمایش یا پنهان کردن آن، مقدار `enabled` را تغییر دهید.
- در بخش `contacts` هر مورد یک `icon` (`phone` یا `pin`) دارد و می‌تواند یک `link` کوچک زیر متن داشته باشد (مثل لینک نقشه).

## مجوزها

فونت وزیرمتن تحت مجوز SIL Open Font License است (فایل `assets/fonts/OFL.txt`).
