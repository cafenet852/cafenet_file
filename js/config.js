// ---------- محدودیت‌های بارگذاری (متن راهنما از همین مقادیر ساخته می‌شود) ----------
// حداکثر تعداد فایل در هر ارسال
const MAX_FILES = 100;

// سقف حجم هر فایل (مگابایت). طرح رایگان Supabase حداکثر ۵۰ مگابایت اجازه می‌دهد.
const MAX_FILE_MB = 50;

// سقف مجموع حجم همهٔ فایل‌های یک ارسال (مگابایت).
// null یعنی بدون سقف مجموع؛ برای محدود کردن، یک عدد بگذارید (مثلاً 500).
const MAX_TOTAL_MB = null;

// همهٔ فرمت‌ها مجاز است، به‌جز پسوندهای ممنوع زیر (فایل‌های اجرایی، اسکریپت‌ها،
// فایل‌های دارای ماکرو و صفحات وب) که با باز کردن، می‌توانند به کامپیوتر آسیب بزنند.
// اگر پسوندی را اینجا تغییر دادید، همین تغییر را در سیاست Supabase هم بدهید
// (همان SQL از روی این فهرست ساخته می‌شود؛ از من بخواهید دوباره بسازم).
const BLOCKED_EXTENSIONS = [
  // برنامه و نصب‌کننده
  "exe", "com", "scr", "pif", "msi", "msp", "mst", "dll", "sys", "drv", "ocx", "cpl",
  "jar", "jnlp", "application", "appref-ms", "gadget", "diagcab",
  "apk", "xapk", "app", "dmg", "pkg", "deb", "rpm", "appimage", "run",
  // اسکریپت
  "bat", "cmd", "vbs", "vbe", "js", "jse", "wsf", "wsh", "ws", "hta",
  "ps1", "psm1", "sh", "command", "reg", "inf", "msc", "scf",
  // میان‌بر و راهنمای اجرایی
  "lnk", "url", "chm", "library-ms", "settingcontent-ms", "searchconnector-ms",
  // اسناد آفیس دارای ماکرو
  "docm", "xlsm", "pptm", "dotm", "xltm", "potm", "xlam", "ppam", "ppsm", "sldm",
  // صفحهٔ وب و فلش
  "html", "htm", "xhtml", "mht", "mhtml", "swf"
];

// اگر فقط چند فرمت مشخص را می‌خواهید مجاز کنید، آن‌ها را اینجا بنویسید
// (مثلاً ["pdf", "jpg"]). آرایه خالی یعنی «همهٔ فرمت‌ها به‌جز ممنوع‌ها».
// در حالت فهرست مشخص، در Supabase هم باید MIME آن‌ها مجاز باشد.
const ALLOWED_EXTENSIONS = [];

const faNumber = value => value.toLocaleString("fa-IR");

export const SITE_CONFIG = {

  // تنظیمات عمومی
  documentTitle: "کافی‌نت البرز | ارتباط با ما",

  // عنوان بزرگ بالای صفحه و متن معرفی (هر آیتم یک خط)
  pageTitle: "پیام‌رسان‌های فعال",

  intro: [
    "برای ارسال فایل، عکس و مدارک،",
    "از طریق پیام‌رسان موردنظر با ما در ارتباط باشید."
  ],

  // پایین صفحه: نام برند (پررنگ) و متن زیر آن
  footerTitle: "کافی‌نت البرز",

  footerText:
    "همراه شما در انجام خدمات اینترنتی و اداری",

  // تنظیمات لوگو
  brand: {
    showLogo: true,
    logo: "assets/images/logo.webp"
  },

  // فعال و غیرفعال کردن بخش‌های اصلی
  sections: {
    messengers: true,
    upload: true,
    contacts: true
  },

  // تنظیمات پیام‌رسان‌ها
  messengers: [

    {
      id: "telegram",
      label: "تلگرام",
      enabled: true,
      accent: "#229ED9",
      description: "ارسال فایل به تلگرام کلیک کنید",
      url: "https://t.me/cafenet852",
      icon: "assets/images/telegram.webp"
    },

    {
      id: "bale",
      label: "بله",
      enabled: true,
      accent: "#127a5b",
      description: "ارسال فایل به بله کلیک کنید",
      url: "https://ble.ir/cafenet852",
      icon: "assets/images/bale.webp"
    },

    {
      id: "eitaa",
      label: "ایتا",
      enabled: true,
      accent: "#E5A32A",
      description: "ارسال فایل به ایتا کلیک کنید",
      url: "https://eitaa.com/cafenet852",
      icon: "assets/images/eitaa.webp"
    },

    {
      id: "rubika",
      label: "روبیکا",
      enabled: false,
      accent: "#16A36A",
      description: "ارسال فایل به روبیکا کلیک کنید",
      url: "https://rubika.ir/cafenet852",
      icon: "assets/images/rubika.webp"
    },

    {
      id: "whatsapp",
      label: "واتساپ",
      enabled: false,
      accent: "#25D366",
      description: "ارسال فایل به واتساپ کلیک کنید",
      url: "https://wa.me/989102172528",
      icon: "assets/images/whatsapp.webp"
    }

  ],

  // تنظیمات بارگذاری مدارک
  upload: {
    enabled: true,

    title: "ارسال آنلاین مدارک",

    multiple: true,

    maxFiles: MAX_FILES,

    // حداکثر تعداد پوشه در هر سفارش (هر پوشه تنظیمات چاپ جدا دارد)
    maxFolders: 20,

    // سقف حجم هر فایل
    maxFileSizeMB: MAX_FILE_MB,

    // سقف مجموع حجم فایل‌های یک ارسال (null = بدون سقف)
    maxTotalSizeMB: MAX_TOTAL_MB,

    allowedExtensions: ALLOWED_EXTENSIONS,

    blockedExtensions: BLOCKED_EXTENSIONS,

    // کادر «تنظیمات چاپ» زیر فایل‌ها. برای حذف کامل کادر: enabled: false
    printOptions: {

      enabled: true,

      title: "تنظیمات چاپ",

      subtitle: "برای همهٔ فایل‌های همین پوشه اعمال می‌شود",

      // کادر با فلش کوچک باز و بسته می‌شود؛ false یعنی در ابتدا بسته باشد
      defaultOpen: true,

      // هر گروه: id (نام ذخیره‌شده)، label، type ("chips" یا "list")، default و options.
      // pair: true یعنی دو گروه پشت‌سرهم کنار هم در یک ردیف قرار بگیرند.
      // برای اضافه کردن گزینه (مثلاً نوع کاغذ جدید) فقط یک خط به options اضافه کنید.
      groups: [

        {
          id: "size",
          label: "اندازهٔ کاغذ",
          type: "chips",
          default: "A4",
          options: [
            { value: "A5", label: "A5" },
            { value: "A4", label: "A4" },
            { value: "A3", label: "A3" }
          ]
        },

        {
          id: "color",
          label: "رنگ چاپ",
          type: "chips",
          pair: true,
          default: "bw",
          options: [
            { value: "color", label: "رنگی" },
            { value: "bw", label: "سیاه‌وسفید" }
          ]
        },

        {
          id: "sides",
          label: "نوع چاپ",
          type: "chips",
          pair: true,
          default: "single",
          options: [
            { value: "single", label: "یک‌رو" },
            { value: "double", label: "دورو" }
          ]
        },

        {
          id: "paper",
          label: "جنس کاغذ",
          type: "list",
          default: "plain",
          options: [
            { value: "plain", label: "کاغذ تحریر معمولی" },
            { value: "glossy120", label: "گلاسه ۱۲۰ گرم" },
            { value: "glossy200", label: "گلاسه ۲۰۰ گرم" },
            { value: "card300", label: "مقوا ۳۰۰ گرم" },
            { value: "photo", label: "کاغذ عکس (براق)" }
          ]
        }

      ],

      // تعداد نسخه
      copies: { label: "تعداد نسخه", min: 1, max: 999, default: 1 },

      // توضیحات اختیاری مشتری
      notes: {
        label: "توضیحات (اختیاری)",
        placeholder: "مثلاً: صفحهٔ ۳ تا ۵ رنگی، منگنه شود، ...",
        maxLength: 500
      }

    }

  },

  // اطلاعات تماس
  // icon: phone | pin
  // ltr: برای نمایش درست شماره‌ها
  // link: لینک کوچک زیر متن (مثل نقشه)
  contacts: [

    {
      id: "phone",
      label: "شماره تماس",
      value: "88765066",
      enabled: true,
      icon: "phone",
      url: "tel:02188765066",
      ltr: true
    },

    {
      id: "address",
      label: "نشانی",
      value:
        "خیابان شریعتی، بالاتر از چهارراه قصر، نبش کوچه اشرفی، پلاک ۸۵۲",
      enabled: true,
      icon: "pin",
      link: {
        label: "مشاهده موقعیت روی نقشه ←",
        url: "https://maps.app.goo.gl/nDvxybfUTjRBLJX8A"
      }
    }

  ]

};
