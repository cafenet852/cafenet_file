import { client } from "./api.js";

export async function getSession() {

  const { data } = await client.auth.getSession();

  return data.session;

}

export async function signIn(email, password) {

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password
  });

  if (error) {

    const message = /invalid login credentials/i.test(error.message)
      ? "ایمیل یا رمز عبور درست نیست."
      : /failed to fetch|network|load failed/i.test(error.message)
        ? "اتصال برقرار نشد. اینترنت یا VPN را بررسی کنید."
        : "ورود انجام نشد. دوباره تلاش کنید.";

    throw new Error(message);

  }

  return data.session;

}

export async function signOut() {

  await client.auth.signOut();

}

export async function changePassword(password) {

  const { error } = await client.auth.updateUser({ password });

  if (error) {

    const message = /same|different/i.test(error.message)
      ? "رمز جدید باید با رمز فعلی فرق داشته باشد."
      : /weak|password/i.test(error.message)
        ? "رمز عبور پذیرفته نشد. رمز قوی‌تری انتخاب کنید."
        : "تغییر رمز انجام نشد. دوباره تلاش کنید.";

    throw new Error(message);

  }

}

export function onAuthChange(callback) {

  client.auth.onAuthStateChange(callback);

}
