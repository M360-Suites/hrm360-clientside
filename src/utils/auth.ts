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

const extractExplicitOnboardingFlag = (obj: UnknownRecord): boolean | null => {
	const flags: unknown[] = [
		obj.isOnboarded,
		obj.onboarded,
		obj.hasCompletedOnboarding,
		obj.onboardingCompleted,
	];
	for (const flag of flags) {
		if (typeof flag === "boolean") return flag;
		if (flag === "true") return true;
		if (flag === "false") return false;
	}
	return null;
};

const hasOrgOnboardingDetails = (obj: unknown): boolean => {
	if (!isRecord(obj)) return false;
	const address = typeof obj.address === "string" ? obj.address.trim() : "";
	const companySize =
		typeof obj.companySize === "string" ? obj.companySize.trim() : "";
	const structure =
		typeof obj.structure === "string" ? obj.structure.trim() : "";
	return Boolean(address || companySize || structure);
};

/**
 * Extracts onboarding completion state from explicit flags on the user, auth
 * response, or organization object. When the backend omits explicit boolean
 * flags on sign-in, falls back to checking whether the organization already
 * has onboarding details (address / companySize / structure) filled in.
 * Having a bare orgId alone never implies onboarding is complete.
 */
export const extractOnboardingState = (
	user: unknown,
	responseData?: unknown,
	orgData?: unknown,
): boolean => {
	const userObj = isRecord(user) ? user : {};
	const resObj = isRecord(responseData) ? responseData : {};
	const resDataObj = isRecord(resObj.data) ? resObj.data : {};

	const orgObjects = [
		orgData,
		userObj.defaultOrg,
		userObj.organization,
		userObj.org,
		resObj.defaultOrg,
		resObj.organization,
		resDataObj.defaultOrg,
		resDataObj.organization,
	].filter(isRecord);

	// 1. Trust explicit boolean flags first
	for (const source of [userObj, resObj, resDataObj, ...orgObjects]) {
		const explicit = extractExplicitOnboardingFlag(source);
		if (explicit !== null) return explicit;
	}

	// 2. If backend omits explicit flag, check if org already has onboarding fields populated
	if (orgObjects.some(hasOrgOnboardingDetails)) {
		return true;
	}

	return false;
};

/**
 * Returns true if the user or auth response explicitly carries an onboarding flag.
 */
export const hasExplicitOnboardingFlag = (
	user: unknown,
	responseData?: unknown,
): boolean => {
	const userObj = isRecord(user) ? user : {};
	const resObj = isRecord(responseData) ? responseData : {};
	const resDataObj = isRecord(resObj.data) ? resObj.data : {};
	return [userObj, resObj, resDataObj].some(
		(source) => extractExplicitOnboardingFlag(source) !== null,
	);
};

/**
 * Safely decodes the JWT `exp` claim in milliseconds, or returns null if absent/opaque.
 */
export const getTokenExpiryMs = (token: string | null): number | null => {
	if (!token) return null;
	const parts = token.trim().split(".");
	if (parts.length !== 3) return null;
	try {
		const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
		const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
		const payload = JSON.parse(atob(padded)) as { exp?: unknown };
		if (typeof payload.exp === "number" && Number.isFinite(payload.exp)) {
			return payload.exp * 1000;
		}
		return null;
	} catch {
		return null;
	}
};

/**
 * Returns true if the JWT is already expired or within `bufferMs` of expiring.
 */
export const isTokenExpiringSoon = (
	token: string | null,
	bufferMs = 2 * 60 * 1000,
): boolean => {
	const expMs = getTokenExpiryMs(token);
	if (expMs === null) return false;
	return expMs - Date.now() <= bufferMs;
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
