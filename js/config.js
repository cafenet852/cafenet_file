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

    hint:
      `حداکثر ${faNumber(MAX_FILES)} فایل، هر فایل تا ${faNumber(MAX_FILE_MB)} مگابایت` +
      (MAX_TOTAL_MB ? `، مجموع حجم تا ${faNumber(MAX_TOTAL_MB)} مگابایت` : "") +
      ".\n" +
      (ALLOWED_EXTENSIONS.length
        ? "فرمت‌های مجاز: " +
          ALLOWED_EXTENSIONS.map(ext => ext.toUpperCase()).join("، ")
        : "همهٔ فرمت‌ها مجاز است، به‌جز فایل‌های برنامه و اسکریپت (مثل EXE، BAT، APK، MSI)."),

    multiple: true,

    maxFiles: MAX_FILES,

    // سقف حجم هر فایل
    maxFileSizeMB: MAX_FILE_MB,

    // سقف مجموع حجم فایل‌های یک ارسال (null = بدون سقف)
    maxTotalSizeMB: MAX_TOTAL_MB,

    allowedExtensions: ALLOWED_EXTENSIONS,

    blockedExtensions: BLOCKED_EXTENSIONS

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
