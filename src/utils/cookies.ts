import Cookies from "js-cookie";

const isProduction = window.location.protocol === "https:";

const DEFAULT_COOKIE_DAYS = 30;

const getCookieOptions = (days: number = DEFAULT_COOKIE_DAYS): Cookies.CookieAttributes => ({
  expires: days,
  path: "/",
  secure: isProduction,
  sameSite: "lax",
});

export const setCookie = (key: string, value: string, days: number = DEFAULT_COOKIE_DAYS) => {
  Cookies.set(key, value, getCookieOptions(days));
};

export const getCookie = (key: string) => {
  return Cookies.get(key) || null;
};

export const removeCookie = (key: string) => {
  Cookies.remove(key, { path: "/" });
};
