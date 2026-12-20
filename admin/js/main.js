import { getStats } from "./api.js";
import { getSession, onAuthChange, signIn, signOut } from "./auth.js";
import { close as closeDrawer, initDrawer, openDrawer } from "./drawer.js";
import { iconSvg, initIcons } from "./icons.js";
import { $, faNumber } from "./utils.js";

import * as dashboardView from "./views/dashboard.js";
import * as requestsView from "./views/requests.js";
import * as accountView from "./views/account.js";

const ROUTES = {
  dashboard: { title: "داشبورد", view: dashboardView },
  requests: { title: "مدیریت مدارک", view: requestsView },
  account: { title: "حساب کاربری", view: accountView }
};

const app = {
  email: "",
  stats: null
};

// ---------- پوسته (روشن/تیره) ----------
function applyTheme(theme) {

  document.documentElement.setAttribute("data-theme", theme);

  try {
    localStorage.setItem("admin-theme", theme);
  } catch (error) {
    // ذخیره‌سازی در دسترس نیست؛ فقط برای همین نشست اعمال می‌شود
  }

  const button = $("#themeBtn");

  button.replaceChildren(iconSvg(theme === "dark" ? "sun" : "moon"));

}

function initTheme() {

  applyTheme(document.documentElement.getAttribute("data-theme") || "light");

  $("#themeBtn").addEventListener("click", () => {

    const dark = document.documentElement.getAttribute("data-theme") === "dark";

    applyTheme(dark ? "light" : "dark");

  });

}

// ---------- آمار و نشانگرها ----------
function updateBadges(newCount) {

  const navCount = $("#navCount");
  const dot = $("#bellDot");

  navCount.hidden = newCount <= 0;
  dot.hidden = newCount <= 0;

  navCount.textContent = faNumber(newCount);
  dot.textContent = faNumber(newCount);

}

async function refreshStats() {

  app.stats = await getStats();

  updateBadges(Number(app.stats.new) || 0);

  return app.stats;

}

// ---------- مسیریابی ----------
const ctx = {
  get email() { return app.email; },
  refreshStats,
  openDrawer,
  rerender: () => route(),
  showLogin: () => showLogin(),
  navigate: name => { location.hash = name; }
};

function currentRoute() {

  const name = location.hash.replace("#", "");

  return ROUTES[name] ? name : "dashboard";

}

function route() {

  const name = currentRoute();
  const entry = ROUTES[name];

  closeDrawer();

  $("#pageTitle").textContent = entry.title;

  document.title = entry.title + " | پنل مدیریت کافی‌نت البرز";

  document.querySelectorAll(".nav").forEach(link => {

    const active = link.dataset.route === name;

    link.classList.toggle("active", active);

    if (active) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }

  });

  closeSidebar();

  entry.view.render($("#view"), ctx);

}

// ---------- منوی موبایل ----------
function openSidebar() {

  $("#sidebar").classList.add("open");
  $("#sidebarBackdrop").hidden = false;

}

function closeSidebar() {

  $("#sidebar").classList.remove("open");
  $("#sidebarBackdrop").hidden = true;

}

// ---------- ورود و خروج ----------
function showLogin(message = "") {

  $("#appShell").hidden = true;
  $("#loginView").hidden = false;

  $("#loginError").textContent = message;
  $("#loginPassword").value = "";

  closeDrawer();

  $("#loginEmail").focus();

}

async function enterApp(session) {

  app.email = (session.user && session.user.email) || "";

  try {

    // این فراخوانی فقط برای حساب مدیر مجاز است
    await refreshStats();

  } catch (error) {

    await signOut();

    showLogin(
      error.code === "forbidden"
        ? "این حساب اجازهٔ دسترسی به پنل را ندارد."
        : error.message
    );

    return;

  }

  $("#loginView").hidden = true;
  $("#appShell").hidden = false;

  $("#sidebarEmail").textContent = app.email;
  $("#avatar").textContent = (app.email[0] || "م").toUpperCase();

  route();

}

function initLogin() {

  $("#loginForm").addEventListener("submit", async event => {

    event.preventDefault();

    const email = $("#loginEmail").value.trim();
    const password = $("#loginPassword").value;
    const error = $("#loginError");
    const button = $("#loginButton");

    error.textContent = "";

    if (!email || !password) {
      error.textContent = "ایمیل و رمز عبور را وارد کنید.";
      return;
    }

    button.disabled = true;
    button.textContent = "در حال ورود...";

    try {

      const session = await signIn(email, password);

      await enterApp(session);

    } catch (failure) {

      error.textContent = failure.message;

    } finally {

      button.disabled = false;
      button.textContent = "ورود";

    }

  });

}

// ---------- شروع ----------
async function start() {

  initIcons();
  initTheme();
  initDrawer();
  initLogin();

  $("#menuToggle").addEventListener("click", openSidebar);
  $("#sidebarBackdrop").addEventListener("click", closeSidebar);

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeSidebar();
  });

  $("#logoutBtn").addEventListener("click", async () => {
    await signOut();
    showLogin();
  });

  $("#bellBtn").addEventListener("click", () => {

    requestsView.filters.status = "new";
    requestsView.filters.search = "";
    requestsView.filters.page = 1;

    if (currentRoute() === "requests") {
      route();
    } else {
      location.hash = "requests";
    }

  });

  window.addEventListener("hashchange", () => {

    if (!$("#appShell").hidden) route();

  });

  // وقتی به تب برمی‌گردی، آمار تازه می‌شود
  document.addEventListener("visibilitychange", () => {

    if (document.visibilityState === "visible" && !$("#appShell").hidden) {
      refreshStats().catch(() => {});
    }

  });

  // خروج از تب دیگر یا انقضای نشست
  onAuthChange(event => {

    if (event === "SIGNED_OUT") showLogin();

  });

  const session = await getSession();

  if (session) {
    await enterApp(session);
  } else {
    showLogin();
  }

}

start();

