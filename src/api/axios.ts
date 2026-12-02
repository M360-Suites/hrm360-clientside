import axios, {
	type AxiosError,
	type InternalAxiosRequestConfig,
} from "axios";
import { getCookie, setCookie } from "../utils/cookies";
import {
	clearAuthSession,
	getTokenExpiryMs,
	isTokenExpiringSoon,
} from "../utils/auth";

const API_BASE_URL =
	import.meta.env.VITE_API_URL ||
	"https://hrm360-backend-yrhr.onrender.com/api";

const api = axios.create({
	baseURL: API_BASE_URL,
	withCredentials: true,
});

const publicAuthRoutes = [
	"/auth/signin",
	"/auth/signup",
	"/auth/send-code",
	"/auth/verify-code",
	"/auth/reset",
	"/auth/activation",
	"/auth/refresh",
];

let refreshPromise: Promise<string> | null = null;

export const refreshAccessToken = async (): Promise<string> => {
	if (refreshPromise) return refreshPromise;

	refreshPromise = (async () => {
		const refreshToken = getCookie("refreshToken");

		const refreshResponse = await axios.post(
			`${API_BASE_URL}/auth/refresh`,
			refreshToken ? { refreshToken } : {},
			{ withCredentials: true },
		);

		const responseData =
			refreshResponse.data?.data || refreshResponse.data || {};

		const newAccessToken: string | undefined =
			responseData?.accessToken ||
			responseData?.token ||
			responseData?.access_token ||
			responseData?.tokens?.accessToken ||
			responseData?.tokens?.token;

		const newRefreshToken: string | undefined =
			responseData?.refreshToken ||
			responseData?.refresh_token ||
			responseData?.tokens?.refreshToken;

		if (!newAccessToken) {
			throw new Error("Refresh successful, but no access token was returned.");
		}

		setCookie("token", newAccessToken);
		if (newRefreshToken) {
			setCookie("refreshToken", newRefreshToken);
		}

		window.dispatchEvent(
			new CustomEvent("auth:token-refreshed", { detail: newAccessToken }),
		);

		return newAccessToken;
	})().finally(() => {
		refreshPromise = null;
	});

	return refreshPromise;
};

const isAuthRejection = (error: unknown): boolean => {
	const status = (error as AxiosError)?.response?.status;
	return status === 401;
};

api.interceptors.request.use(
	async (config) => {
		let token = getCookie("token");
		const orgId = getCookie("orgId");

		const url = config.url || "";
		const isPublicAuthRoute = publicAuthRoutes.some((route) =>
			url.startsWith(route),
		);

		if (token && !isPublicAuthRoute && isTokenExpiringSoon(token)) {
			const expMs = getTokenExpiryMs(token);
			const isAlreadyExpired = expMs !== null && Date.now() >= expMs;
			try {
				token = await refreshAccessToken();
			} catch (refreshError) {
				// Only abort & redirect if the current token is already expired AND refresh returned 401.
				// If the current token is still valid, let the request proceed instead of kicking the user out.
				if (isAlreadyExpired && isAuthRejection(refreshError)) {
					clearAuthSession();
					if (window.location.pathname !== "/login") {
						window.location.href = "/login";
					}
					return Promise.reject(refreshError);
				}
			}
		}

		if (token && !isPublicAuthRoute) {
			config.headers.Authorization = `Bearer ${token}`;
		}

		if (orgId && !isPublicAuthRoute) {
			config.headers["x-org-id"] = orgId;
		}

		return config;
	},
	(error) => Promise.reject(error),
);

api.interceptors.response.use(
	(response) => response,
	async (error: AxiosError<unknown>) => {
		const originalRequest = error.config as
			| (InternalAxiosRequestConfig & { _retry?: boolean })
			| undefined;

		const status = error.response?.status;
		const url = originalRequest?.url || "";
		const isPublicAuthRoute = publicAuthRoutes.some((route) =>
			url.startsWith(route),
		);

		if (
			status !== 401 ||
			isPublicAuthRoute ||
			!originalRequest ||
			originalRequest._retry
		) {
			console.error("API Error:", {
				status,
				url: error.config?.url,
				message: error.response?.data,
			});

			if (status === 401 && !isPublicAuthRoute && originalRequest?._retry) {
				clearAuthSession();
				if (window.location.pathname !== "/login") {
					window.location.href = "/login";
				}
			}

			return Promise.reject(error);
		}

		originalRequest._retry = true;

		try {
			const newAccessToken = await refreshAccessToken();
			originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
			return api(originalRequest);
		} catch (refreshError) {
			// Only log the user out when /auth/refresh explicitly rejects (401/403).
			// Do not clear session on transient 500 or temporary network errors.
			if (isAuthRejection(refreshError)) {
				clearAuthSession();
				if (window.location.pathname !== "/login") {
					window.location.href = "/login";
				}
			}
			return Promise.reject(refreshError);
		}
	},
);

export default api;
