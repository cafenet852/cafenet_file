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

    hint: "حداکثر ۱۰۰ فایل، هر فایل تا ۱۰۰ مگابایت. فرمت‌های مجاز: \n PDF، JPG، JPEG، PNG، DOC، DOCX، TIF، XLS، XLSX، ZIP",

    multiple: true,

    maxFiles: 100,

    maxFileSizeMB: 100,

    // فقط این فرمت‌ها مجاز هستند. آرایه خالی یعنی همه فرمت‌ها (پیشنهاد نمی‌شود).
    // اگر فرمتی را اضافه کردید، در Supabase هم باید همین فرمت (MIME) مجاز شود.
    allowedExtensions: [
      "pdf",
      "jpg", "jpeg", "png", "webp",
      "doc", "docx", "tif",
      "xls", "xlsx",
      "ppt", "pptx",
      "txt",
      "zip"
    ]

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
