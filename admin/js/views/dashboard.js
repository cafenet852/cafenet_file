import { listRequests } from "../api.js";
import { iconSvg, initIcons } from "../icons.js";
import {
  badge,
  dayKey,
  errorBlock,
  faNumber,
  formatDate,
  formatSize,
  h,
  loadingBlock,
  weekdayName
} from "../utils.js";

const DAY = 24 * 60 * 60 * 1000;

function statCard(label, icon, value, caption) {

  const iconBox = h("span", { class: "stat-icon" });

  iconBox.append(iconSvg(icon));

  return h(
    "div",
    { class: "stat" },
    h("div", { class: "stat-top" }, h("span", { class: "muted" }, label), iconBox),
    h("h2", {}, faNumber(value)),
    h("p", {}, caption)
  );

}

function statusRow(title, caption, content) {

  return h(
    "div",
    { class: "setting-row" },
    h("div", {}, h("strong", {}, title), h("small", {}, caption)),
    content
  );

}

// نمودار میله‌ای ۷ روز اخیر (فایل‌های دریافتی)
function weekChart(week) {

  const counts = new Map(
    (week || []).map(item => [String(item.day), Number(item.files) || 0])
  );

  const now = Date.now();

  const days = [];

  for (let i = 6; i >= 0; i--) {

    const date = new Date(now - i * DAY);

    days.push({
      label: weekdayName(date),
      files: counts.get(dayKey(date)) || 0
    });

  }

  const max = Math.max(1, ...days.map(day => day.files));

  return h(
    "div",
    { class: "bar-chart", role: "img", "aria-label": "تعداد فایل‌های دریافتی در هفت روز گذشته" },
    days.map(day => {

      const bar = h("div", { class: "bar", title: faNumber(day.files) + " فایل" });

      bar.style.height = Math.max(3, Math.round((day.files / max) * 100)) + "%";

      return h(
        "div",
        { class: "bar-col" },
        h("small", { class: "bar-value" }, day.files ? faNumber(day.files) : ""),
        bar,
        h("small", {}, day.label)
      );

    })
  );

}

export async function render(root, ctx) {

  root.replaceChildren(loadingBlock());

  let stats;
  let recent;

  try {

    [stats, recent] = await Promise.all([
      ctx.refreshStats(),
      listRequests({ page: 1, pageSize: 4 })
    ]);

  } catch (error) {

    root.replaceChildren(errorBlock(error, () => render(root, ctx)));

    return;

  }

  const welcomeIcon = h("div", { class: "welcome-icon" });

  welcomeIcon.append(iconSvg("files"));

  const recentList = recent.rows.length
    ? recent.rows.map(request => {

        const row = h(
          "button",
          { class: "request-mini", type: "button" },
          h(
            "div",
            {},
            h("strong", {}, request.customer_name),
            h(
              "span",
              { class: "muted block" },
              faNumber((request.files || []).length) + " فایل · " +
                formatDate(request.created_at)
            )
          ),
          badge(request.status)
        );

        row.addEventListener("click", () =>
          ctx.openDrawer(request, {
            onChange: () => ctx.rerender(),
            onDelete: () => ctx.rerender()
          })
        );

        return row;

      })
    : h("div", { class: "empty" }, "هنوز درخواستی ثبت نشده است.");

  root.replaceChildren(

    h(
      "div",
      { class: "welcome" },
      h(
        "div",
        {},
        h("h3", {}, "سلام، خوش آمدید"),
        h(
          "p",
          {},
          stats.new > 0
            ? faNumber(stats.new) + " درخواست جدید در انتظار بررسی است."
            : "درخواست جدیدی در انتظار بررسی نیست."
        )
      ),
      welcomeIcon
    ),

    h(
      "div",
      { class: "stats" },
      statCard("درخواست جدید", "mail", stats.new, "در انتظار بررسی"),
      statCard("در حال بررسی", "clock", stats.review, "در دست انجام"),
      statCard("تکمیل‌شده", "check", stats.done, "درخواست‌های انجام‌شده"),
      statCard("فایل دریافتی", "files", stats.files, "مجموع فایل‌ها")
    ),

    h(
      "div",
      { class: "dashboard-grid" },

      h(
        "div",
        { class: "card" },
        h(
          "div",
          { class: "card-title" },
          h("h3", {}, "آخرین درخواست‌ها"),
          h("a", { class: "link-btn", href: "#requests" }, "مشاهده همه ←")
        ),
        h("div", {}, recentList)
      ),

      h(
        "div",
        { class: "card" },
        h("div", { class: "card-title" }, h("h3", {}, "وضعیت سیستم")),
        statusRow("پایگاه‌داده", "اتصال به Supabase", h("span", { class: "badge done" }, "متصل")),
        statusRow("ذخیره‌سازی مدارک", "دسترسی فقط برای مدیر", h("span", { class: "badge done" }, "خصوصی")),
        statusRow("حجم کل مدارک", "فضای مصرف‌شده", h("strong", {}, formatSize(stats.size))),
        statusRow("درخواست‌های امروز", "از ابتدای امروز", h("strong", {}, faNumber(stats.today)))
      )

    ),

    h(
      "div",
      { class: "card chart-card" },
      h("div", { class: "card-title" }, h("h3", {}, "فایل‌های دریافتی در ۷ روز گذشته")),
      weekChart(stats.week)
    )

  );

  initIcons(root);

}

