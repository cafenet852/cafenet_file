import { changePassword, signOut } from "../auth.js";
import { h, toast } from "../utils.js";

const MIN_LENGTH = 10;

export function render(root, ctx) {

  const password = h("input", {
    id: "newPassword",
    type: "password",
    dir: "ltr",
    autocomplete: "new-password",
    minlength: String(MIN_LENGTH)
  });

  const repeat = h("input", {
    id: "repeatPassword",
    type: "password",
    dir: "ltr",
    autocomplete: "new-password"
  });

  const error = h("p", { class: "form-error", role: "alert" });

  const submit = h("button", { class: "primary", type: "submit" }, "تغییر رمز عبور");

  const form = h(
    "form",
    { novalidate: true },
    h(
      "div",
      { class: "form-grid" },
      h(
        "div",
        { class: "form-group" },
        h("label", { for: "newPassword" }, "رمز عبور جدید"),
        password
      ),
      h(
        "div",
        { class: "form-group" },
        h("label", { for: "repeatPassword" }, "تکرار رمز عبور جدید"),
        repeat
      )
    ),
    error,
    h("div", { class: "btn-row" }, submit)
  );

  form.addEventListener("submit", async event => {

    event.preventDefault();

    error.textContent = "";

    if (password.value.length < MIN_LENGTH) {
      error.textContent =
        "رمز عبور باید حداقل ۱۰ نویسه باشد (ترجیحاً ترکیبی از حرف، عدد و نماد).";
      return;
    }

    if (password.value !== repeat.value) {
      error.textContent = "رمز جدید و تکرار آن یکسان نیست.";
      return;
    }

    submit.disabled = true;

    try {

      await changePassword(password.value);

      password.value = "";
      repeat.value = "";

      toast("رمز عبور تغییر کرد.");

    } catch (failure) {

      error.textContent = failure.message;

    } finally {

      submit.disabled = false;

    }

  });

  const logout = h("button", { class: "secondary", type: "button" }, "خروج از پنل");

  logout.addEventListener("click", async () => {
    await signOut();
    ctx.showLogin();
  });

  root.replaceChildren(

    h(
      "div",
      { class: "heading" },
      h("h2", {}, "حساب کاربری"),
      h("p", {}, "رمز عبور و خروج از پنل")
    ),

    h(
      "div",
      { class: "card" },
      h(
        "div",
        { class: "setting-row" },
        h("div", {}, h("strong", {}, "ایمیل ورود"), h("small", {}, "حساب مدیر")),
        h("span", { dir: "ltr", class: "email-value" }, ctx.email || "—")
      )
    ),

    h("div", { class: "card spaced" }, h("div", { class: "card-title" }, h("h3", {}, "تغییر رمز عبور")), form),

    h("div", { class: "card spaced" }, h("div", { class: "btn-row" }, logout))

  );

}
