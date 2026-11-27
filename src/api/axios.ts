import axios, {
	type AxiosError,
	type InternalAxiosRequestConfig,
} from "axios";
import { getCookie, removeCookie, setCookie } from "../utils/cookies";

const api = axios.create({
	baseURL:
		import.meta.env.VITE_API_URL ||
		"https://hrm360-backend-yrhr.onrender.com/api",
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

let isRefreshing = false;
let failedQueue: {
	resolve: (token: string) => void;
	reject: (error: unknown) => void;
}[] = [];

const processQueue = (
	error: unknown,
	token: string | null = null,
) => {
	failedQueue.forEach((promise) => {
		if (error) {
			promise.reject(error);
		} else if (token) {
			promise.resolve(token);
		}
	});

	failedQueue = [];
};

const clearSession = () => {
	removeCookie("token");
	removeCookie("refreshToken");
	removeCookie("user");
	removeCookie("orgId");
	removeCookie("isOnboarded");
	removeCookie("resetToken");
};

api.interceptors.request.use(
	(config) => {
		const token = getCookie("token");
		const orgId = getCookie("orgId");

		const url = config.url || "";
		const isPublicAuthRoute = publicAuthRoutes.some((route) =>
			url.startsWith(route),
		);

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
	(response) => {

		return response;
	},
	async (error: AxiosError<any>) => {
		const originalRequest =
			error.config as InternalAxiosRequestConfig & {
				_retry?: boolean;
			};

		const status = error.response?.status;
		const url = originalRequest?.url || "";
		const isPublicAuthRoute = publicAuthRoutes.some((route) =>
			url.startsWith(route),
		);

		if (status !== 401 || isPublicAuthRoute || originalRequest?._retry) {
			console.error("API Error:", {
				status,
				url: error.config?.url,
				message: error.response?.data,
			});

			if (status === 401 && !isPublicAuthRoute && originalRequest?._retry) {
				clearSession();
				if (window.location.pathname !== "/login") {
					window.location.href = "/login";
				}
			}

			return Promise.reject(error);
		}

		originalRequest._retry = true;

		if (isRefreshing) {
			return new Promise((resolve, reject) => {
				failedQueue.push({ resolve, reject });
			})
				.then((newToken) => {
					originalRequest.headers.Authorization = `Bearer ${newToken}`;
					return api(originalRequest);
				})
				.catch((queueError) => Promise.reject(queueError));
		}

		isRefreshing = true;

		try {
			const refreshToken = getCookie("refreshToken");

			const refreshResponse = await axios.post(
				`${import.meta.env.VITE_API_URL || "https://hrm360-backend-yrhr.onrender.com/api"}/auth/refresh`,
				refreshToken ? { refreshToken } : {},
				{
					withCredentials: true,
				},
			);

			const responseData =
				refreshResponse.data?.data || refreshResponse.data;

			const newAccessToken =
				responseData?.accessToken ||
				responseData?.token ||
				responseData?.access_token;

			const newRefreshToken =
				responseData?.refreshToken ||
				responseData?.refresh_token;

			if (!newAccessToken) {
				throw new Error(
					"Refresh successful, but no access token was returned.",
				);
			}

			setCookie("token", newAccessToken);
			if (newRefreshToken) {
				setCookie("refreshToken", newRefreshToken);
			}

			processQueue(null, newAccessToken);

			originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

			return api(originalRequest);
		} catch (refreshError) {
			processQueue(refreshError, null);
			clearSession();

			if (window.location.pathname !== "/login") {
				window.location.href = "/login";
			}

			return Promise.reject(refreshError);
		} finally {
			isRefreshing = false;
		}
	},
);

export default api;
