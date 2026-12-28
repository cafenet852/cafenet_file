import { SITE_CONFIG } from "./config.js";
import { initializeUpload } from "./upload.js";
import { initPrintOptions } from "./print.js";

// آیکن‌های بخش تماس
const ICONS = {

  phone: `
    <svg viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2z"/>
    </svg>`,

  pin: `
    <svg viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/>
      <circle cx="12" cy="10" r="2.5"/>
    </svg>`

};

// جلوگیری از تزریق HTML در مقادیر تنظیمات
function escapeHtml(value) {

  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);

}


// نمایش پیام‌رسان‌ها
function renderMessengers() {

  const section = document.querySelector("#messengersSection");
  const grid = document.querySelector("#messengersGrid");

  const enabledMessengers =
    SITE_CONFIG.messengers.filter(item => item.enabled);

  section.hidden =
    !SITE_CONFIG.sections.messengers ||
    enabledMessengers.length === 0;

  grid.innerHTML = enabledMessengers.map(item => `

    <a
      class="social-card"
      href="${escapeHtml(item.url)}"
      target="_blank"
      rel="noopener noreferrer"
      style="--accent:${escapeHtml(item.accent || "#176b53")}"
    >

      <img src="${escapeHtml(item.icon)}" width="76" height="76" alt="${escapeHtml(item.label)}">

      <strong>${escapeHtml(item.label)}</strong>

      <span>${escapeHtml(item.description || "")}</span>

    </a>

  `).join("");

}


// نمایش اطلاعات تماس
function renderContacts() {

  const section = document.querySelector("#contactSection");
  const list = document.querySelector("#contactItems");

  const enabledContacts =
    SITE_CONFIG.contacts.filter(item => item.enabled);

  section.hidden =
    !SITE_CONFIG.sections.contacts ||
    enabledContacts.length === 0;

  list.innerHTML = enabledContacts.map(item => {

    const value = item.url
      ? `<a href="${escapeHtml(item.url)}"${item.ltr ? ' dir="ltr"' : ""}>${escapeHtml(item.value)}</a>`
      : escapeHtml(item.value);

    const link = item.link
      ? `<a
          class="map-link"
          href="${escapeHtml(item.link.url)}"
          target="_blank"
          rel="noopener noreferrer"
        >${escapeHtml(item.link.label)}</a>`
      : "";

    return `

      <div class="contact-item">

        <div class="contact-icon">
          ${ICONS[item.icon] || ""}
        </div>

        <div class="contact-info">

          <small>${escapeHtml(item.label)}</small>

          <strong>${value}</strong>

          ${link}

        </div>

      </div>

    `;

  }).join("");

}


// اعمال تنظیمات عمومی
function applyConfig() {

  document.title = SITE_CONFIG.documentTitle;

  document.querySelector("#pageTitle").textContent =
    SITE_CONFIG.pageTitle;

  document.querySelector("#pageIntro").innerHTML =
    SITE_CONFIG.intro.map(escapeHtml).join("<br>");

  const logo = document.querySelector("#brandLogo");

  logo.hidden = !SITE_CONFIG.brand.showLogo;
  logo.src = SITE_CONFIG.brand.logo;

  document.querySelector("#footerText").innerHTML =
    `<strong>${escapeHtml(SITE_CONFIG.footerTitle)}</strong><br>` +
    escapeHtml(SITE_CONFIG.footerText);

  // نمایش پیام‌رسان‌ها
  renderMessengers();

  // نمایش تماس‌ها
  renderContacts();

  // تنظیمات آپلود
  const uploadSection =
    document.querySelector("#uploadSection");

  uploadSection.hidden =
    !SITE_CONFIG.sections.upload ||
    !SITE_CONFIG.upload.enabled;

  document.querySelector("#uploadTitle").textContent =
    SITE_CONFIG.upload.title;


}


// شروع برنامه
applyConfig();

// راه‌اندازی آپلود در صورت فعال بودن
if (
  SITE_CONFIG.sections.upload &&
  SITE_CONFIG.upload.enabled
) {

  initializeUpload({
    config: SITE_CONFIG.upload,
    print: initPrintOptions(SITE_CONFIG.upload.printOptions)
  });

}
