import { getCookie, removeCookie } from "./cookies";

type UnknownRecord = Record<string, unknown>;

const ADMIN_ROLES = new Set([
	"admin",
	"super_admin",
	"superadmin",
	"owner",
	"org_admin",
	"administrator",
]);

const HR_ROLES = new Set([
	...ADMIN_ROLES,
	"hr",
	"hr_staff",
	"hr_admin",
	"human resources",
]);

const isRecord = (value: unknown): value is UnknownRecord =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const normalizeRole = (role: unknown): string =>
	typeof role === "string" ? role.trim().toLowerCase() : "";

const extractRoles = (user: unknown): string[] => {
	if (!isRecord(user)) return [];
	const roles: string[] = [];

	const single = normalizeRole(user.role);
	if (single) roles.push(single);

	if (Array.isArray(user.roles)) {
		for (const item of user.roles) {
			const normalized = normalizeRole(item);
			if (normalized) roles.push(normalized);
		}
	}

	return roles;
};

/**
 * Returns true ONLY when the user has an explicitly assigned administrator role.
 * Missing, null, or empty roles are never granted administrator access.
 */
export const isAdminUser = (user: unknown): boolean => {
	const roles = extractRoles(user);
	if (roles.length === 0) return false;
	return roles.some((role) => ADMIN_ROLES.has(role));
};

/**
 * Returns true for explicitly assigned Admin or HR staff roles.
 */
export const isHrOrAdminUser = (user: unknown): boolean => {
	const roles = extractRoles(user);
	if (roles.length === 0) return false;
	return roles.some((role) => HR_ROLES.has(role));
};

/**
 * Strictly extracts onboarding completion state from explicit flags on the user
 * or auth response. Having an orgId alone does NOT imply onboarding is complete.
 */
export const extractOnboardingState = (
	user: unknown,
	responseData?: unknown,
): boolean => {
	const userObj = isRecord(user) ? user : {};
	const resObj = isRecord(responseData) ? responseData : {};
	const resDataObj = isRecord(resObj.data) ? resObj.data : {};

	const candidates: unknown[] = [
		userObj.isOnboarded,
		userObj.onboarded,
		userObj.hasCompletedOnboarding,
		userObj.onboardingCompleted,
		resObj.isOnboarded,
		resObj.onboarded,
		resDataObj.isOnboarded,
		resDataObj.onboarded,
	];

	for (const candidate of candidates) {
		if (typeof candidate === "boolean") return candidate;
		if (candidate === "true") return true;
		if (candidate === "false") return false;
	}

	return false;
};

/**
 * Validates token format safely (handles base64url JWTs without forcing client-side expiry).
 */
export const isValidToken = (token: string | null): boolean => {
	if (!token) return false;
	const trimmed = token.trim();
	if (!trimmed || trimmed === "undefined" || trimmed === "null") return false;

	const parts = trimmed.split(".");
	if (parts.length === 3) {
		try {
			const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
			const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
			JSON.parse(atob(padded));
			return true;
		} catch {
			return false;
		}
	}

	return true;
};

/**
 * Checks whether the current browser session has completed onboarding.
 */
export const hasCompletedOnboarding = (user?: unknown): boolean => {
	const orgId = getCookie("orgId");
	const cookieFlag = getCookie("isOnboarded");
	if (!orgId || cookieFlag !== "true") return false;

	if (isRecord(user)) {
		const explicitFlags = [
			user.isOnboarded,
			user.onboarded,
			user.hasCompletedOnboarding,
			user.onboardingCompleted,
		];
		for (const flag of explicitFlags) {
			if (flag === false || flag === "false") return false;
		}
	}

	return true;
};

/**
 * Clears all auth-related session cookies in one consistent place.
 */
export const clearAuthSession = (): void => {
	removeCookie("token");
	removeCookie("refreshToken");
	removeCookie("user");
	removeCookie("orgId");
	removeCookie("isOnboarded");
	removeCookie("resetToken");
};
