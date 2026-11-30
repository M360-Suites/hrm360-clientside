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
 * Safely decodes the JWT payload object, or returns null if invalid/opaque.
 */
export const decodeTokenPayload = (token: string | null): UnknownRecord | null => {
	if (!token) return null;
	const parts = token.trim().split(".");
	if (parts.length !== 3) return null;
	try {
		const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
		const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
		const parsed: unknown = JSON.parse(atob(padded));
		return isRecord(parsed) ? parsed : null;
	} catch {
		return null;
	}
};

const extractEntityId = (value: unknown): string => {
	if (typeof value === "string") return value.trim();
	if (isRecord(value)) {
		return String(value._id || value.id || value.userId || "").trim();
	}
	return "";
};

const hasExplicitAdminClaim = (obj: UnknownRecord): boolean => {
	if (obj.isAdmin === true || obj.isSuperAdmin === true || obj.isOwner === true) {
		return true;
	}

	const typeFields = [obj.type, obj.userType, obj.accountType];
	for (const field of typeFields) {
		if (ADMIN_ROLES.has(normalizeRole(field))) return true;
	}

	const roles = extractRoles(obj);
	return roles.some((role) => ADMIN_ROLES.has(role));
};

export interface AdminCheckContext {
	token?: string | null;
	responseData?: unknown;
	org?: unknown;
}

/**
 * Returns true ONLY when the user has an explicitly assigned administrator role,
 * explicit admin JWT claim, admin response entity, or organization ownership.
 * Missing, null, or empty roles on a regular account are never granted admin access.
 */
export const isAdminUser = (
	user: unknown,
	context?: AdminCheckContext,
): boolean => {
	if (!isRecord(user)) return false;

	// 1. Explicit role / flag on user object
	if (hasExplicitAdminClaim(user)) return true;

	// 2. Explicit admin claim inside JWT token payload
	const token = context?.token !== undefined ? context.token : getCookie("token");
	const jwtPayload = decodeTokenPayload(token);
	if (jwtPayload && hasExplicitAdminClaim(jwtPayload)) return true;

	// 3. Explicit `admin` object returned by auth response
	if (isRecord(context?.responseData)) {
		const res = context.responseData;
		const resData = isRecord(res.data) ? res.data : {};
		if (isRecord(res.admin) || isRecord(resData.admin)) return true;
	}

	// 4. Explicit org membership role or org ownership (createdBy / ownerId / admin)
	const userId = extractEntityId(user);
	const orgCandidates = [
		context?.org,
		user.defaultOrg,
		user.organization,
		user.org,
	].filter(isRecord);

	for (const org of orgCandidates) {
		const nested = isRecord(org.organization)
			? org.organization
			: isRecord(org.org)
				? org.org
				: org;

		if (hasExplicitAdminClaim(org) || hasExplicitAdminClaim(nested)) {
			return true;
		}

		if (userId) {
			const ownerIds = [
				extractEntityId(nested.createdBy),
				extractEntityId(nested.ownerId),
				extractEntityId(nested.owner),
				extractEntityId(nested.admin),
				extractEntityId(nested.userId),
			].filter(Boolean);
			if (ownerIds.includes(userId)) return true;
		}
	}

	return false;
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
