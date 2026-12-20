import { listRequests } from "../api.js";
import { PAGE_SIZE } from "../config.js";
import { iconSvg } from "../icons.js";
import {
  STATUS,
  STATUS_ORDER,
  badge,
  debounce,
  errorBlock,
  faNumber,
  formatDate,
  formatSize,
  h,
  totalSize
} from "../utils.js";

// فیلترها بین جابه‌جایی صفحه‌ها حفظ می‌شوند
export const filters = { search: "", status: "", page: 1 };

export async function render(root, ctx) {

  const search = h("input", {
    class: "field search",
    type: "search",
    placeholder: "جست‌وجوی نام مشتری...",
    "aria-label": "جست‌وجوی نام مشتری",
    maxlength: "100"
  });

  search.value = filters.search;

  const status = h(
    "select",
    { class: "field", "aria-label": "فیلتر وضعیت" },
    h("option", { value: "" }, "همه وضعیت‌ها"),
    STATUS_ORDER.map(key => h("option", { value: key }, STATUS[key].label))
  );

  status.value = filters.status;

  const refresh = h(
    "button",
    { class: "icon-btn", type: "button", "aria-label": "بارگذاری دوباره" }
  );

  refresh.append(iconSvg("refresh"));

  const tbody = h("tbody");

  const info = h("span", { class: "muted", "aria-live": "polite" });

  const previous = h("button", { class: "secondary", type: "button" }, "قبلی");
  const next = h("button", { class: "secondary", type: "button" }, "بعدی");

  const showMessage = (node, columns = 6) => {

    tbody.replaceChildren(
      h("tr", {}, h("td", { colspan: String(columns), class: "empty" }, node))
    );

  };

  async function load() {

    showMessage("در حال بارگذاری...");

    previous.disabled = true;
    next.disabled = true;

    let result;

    try {

      result = await listRequests({
        search: filters.search,
        status: filters.status,
        page: filters.page,
        pageSize: PAGE_SIZE
      });

    } catch (error) {

      showMessage(errorBlock(error, load));

      info.textContent = "";

      return;

    }

    const pages = Math.max(1, Math.ceil(result.count / PAGE_SIZE));

    // اگر صفحه دیگر وجود ندارد (مثلاً بعد از حذف)، به آخرین صفحه برو
    if (filters.page > pages) {

      filters.page = pages;

      return load();

    }

    if (!result.rows.length) {

      showMessage("موردی پیدا نشد.");

    } else {

      tbody.replaceChildren(
        ...result.rows.map(request => {

          const view = h("button", { class: "action", type: "button" }, "مشاهده");

          view.addEventListener("click", () =>
            ctx.openDrawer(request, {
              onChange: () => { load(); ctx.refreshStats().catch(() => {}); },
              onDelete: () => { load(); ctx.refreshStats().catch(() => {}); }
            })
          );

          return h(
            "tr",
            {},
            h("td", {}, h("strong", {}, request.customer_name)),
            h("td", {}, faNumber((request.files || []).length) + " فایل"),
            h("td", {}, formatSize(totalSize(request.files))),
            h("td", {}, formatDate(request.created_at)),
            h("td", {}, badge(request.status)),
            h("td", {}, view)
          );

        })
      );

    }

    info.textContent =
      "صفحه " + faNumber(filters.page) + " از " + faNumber(pages) +
      " · " + faNumber(result.count) + " درخواست";

    previous.disabled = filters.page <= 1;
    next.disabled = filters.page >= pages;

  }

  search.addEventListener(
    "input",
    debounce(() => {
      filters.search = search.value;
      filters.page = 1;
      load();
    })
  );

  status.addEventListener("change", () => {
    filters.status = status.value;
    filters.page = 1;
    load();
  });

  refresh.addEventListener("click", load);

  previous.addEventListener("click", () => {
    filters.page = Math.max(1, filters.page - 1);
    load();
  });

  next.addEventListener("click", () => {
    filters.page += 1;
    load();
  });

  root.replaceChildren(

    h(
      "div",
      { class: "heading" },
      h("h2", {}, "مدیریت مدارک مشتریان"),
      h("p", {}, "مشاهده، دانلود و پیگیری درخواست‌های ارسال مدارک")
    ),

    h(
      "div",
      { class: "card" },

      h("div", { class: "toolbar" }, search, status, refresh),

      h(
        "div",
        { class: "table-wrap" },
        h(
          "table",
          {},
          h(
            "thead",
            {},
            h(
              "tr",
              {},
              ["نام مشتری", "تعداد فایل", "حجم", "تاریخ", "وضعیت", "عملیات"].map(
                title => h("th", { scope: "col" }, title)
              )
            )
          ),
          tbody
        )
      ),

      h("div", { class: "pagination" }, info, h("div", { class: "btn-row" }, previous, next))

    )

  );

  load();

}
