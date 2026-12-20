// اجرا قبل از رسم صفحه تا پوستهٔ انتخاب‌شده بدون چشمک‌زدن اعمال شود
(function () {

  var theme = null;

  try {
    theme = localStorage.getItem("admin-theme");
  } catch (error) {
    theme = null;
  }

  if (theme !== "dark" && theme !== "light") {
    theme = window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  document.documentElement.setAttribute("data-theme", theme);

})();
