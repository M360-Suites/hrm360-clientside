import { create } from "zustand";
import api from "../api/axios";
import { getCookie } from "../utils/cookies";

type UnknownRecord = Record<string, unknown>;

export interface AnalyticsKpi {
	key: string;
	label: string;
	value: number | string;
	rawKey: string;
}

export interface AnalyticsChartPoint {
	label: string;
	value: number;
	secondaryValue?: number;
}

export interface AnalyticsSection {
	id: string;
	title: string;
	metrics: AnalyticsKpi[];
}

export interface PerformanceReviewRecord {
	id: string;
	employeeId: string;
	employeeName?: string;
	departmentId: string;
	departmentName?: string;
	period: string;
	score?: number | string;
	status?: string;
	createdAt?: string;
}

export interface RecordPerformanceReviewPayload {
	employeeId: string;
	departmentId: string;
	period: string;
}

export interface NormalizedAnalytics {
	kpis: AnalyticsKpi[];
	sections: AnalyticsSection[];
	trendSeries: { title: string; points: AnalyticsChartPoint[] } | null;
	breakdownSeries: { title: string; points: AnalyticsChartPoint[] } | null;
	reviews: PerformanceReviewRecord[];
	raw: UnknownRecord;
}

interface AnalyticsState {
	analytics: NormalizedAnalytics | null;
	sessionReviews: PerformanceReviewRecord[];
	isLoading: boolean;
	isSubmitting: boolean;
	error: string | null;
	lastUpdatedAt: string | null;

	fetchAnalytics: () => Promise<NormalizedAnalytics | null>;
	recordPerformanceReview: (
		payload: RecordPerformanceReviewPayload,
		meta?: { employeeName?: string; departmentName?: string },
	) => Promise<boolean>;
	clearError: () => void;
}

const isRecord = (value: unknown): value is UnknownRecord =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const getOrgConfig = () => {
	const orgId = getCookie("orgId");
	if (!orgId) {
		throw new Error("Organization ID missing. Please complete onboarding first.");
	}
	return {
		headers: {
			"x-org-id": orgId,
		},
	};
};

const getErrorMessage = (error: unknown, fallback: string) => {
	const err = error as {
		response?: { data?: { message?: string; error?: string } };
		message?: string;
	};
	return (
		err?.response?.data?.message ||
		err?.response?.data?.error ||
		err?.message ||
		fallback
	);
};

export const humanizeKey = (key: string): string => {
	return key
		.replace(/([a-z0-9])([A-Z])/g, "$1 $2")
		.replace(/[_-]+/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.replace(/\b\w/g, (char) => char.toUpperCase());
};

const IGNORED_META_KEYS = new Set([
	"_id",
	"id",
	"__v",
	"status",
	"message",
	"success",
	"orgId",
	"organizationId",
	"organization",
	"createdAt",
	"updatedAt",
]);

const normalizeReview = (
	raw: unknown,
	index: number,
): PerformanceReviewRecord | null => {
	if (!isRecord(raw)) return null;

	const empObj = isRecord(raw.employee)
		? raw.employee
		: isRecord(raw.employeeId)
			? raw.employeeId
			: null;
	const deptObj = isRecord(raw.department)
		? raw.department
		: isRecord(raw.dept)
			? raw.dept
			: isRecord(raw.departmentId)
				? raw.departmentId
				: null;

	const employeeId = String(
		(empObj ? empObj._id || empObj.id : raw.employeeId) || "",
	).trim();
	const departmentId = String(
		(deptObj ? deptObj._id || deptObj.id : raw.departmentId || raw.deptId) || "",
	).trim();
	const period = String(raw.period || raw.cycle || raw.quarter || "").trim();

	if (!employeeId && !period && !raw._id && !raw.id) return null;

	const score =
		typeof raw.score === "number" || typeof raw.score === "string"
			? raw.score
			: typeof raw.rating === "number" || typeof raw.rating === "string"
				? raw.rating
				: undefined;

	return {
		id: String(raw._id || raw.id || `review-${index}-${Date.now()}`),
		employeeId: employeeId || "-",
		employeeName:
			(typeof raw.employeeName === "string" && raw.employeeName) ||
			(empObj && typeof empObj.name === "string" ? empObj.name : undefined),
		departmentId: departmentId || "-",
		departmentName:
			(typeof raw.departmentName === "string" && raw.departmentName) ||
			(deptObj && typeof deptObj.name === "string" ? deptObj.name : undefined),
		period: period || "Current Period",
		score,
		status: typeof raw.status === "string" ? raw.status : "Recorded",
		createdAt:
			typeof raw.createdAt === "string"
				? raw.createdAt
				: typeof raw.date === "string"
					? raw.date
					: undefined,
	};
};

const extractChartPoints = (arr: unknown[]): AnalyticsChartPoint[] => {
	const points: AnalyticsChartPoint[] = [];
	for (let i = 0; i < arr.length; i += 1) {
		const item = arr[i];
		if (!isRecord(item)) continue;

		const labelCandidate =
			item.label ??
			item.name ??
			item.month ??
			item.period ??
			item.department ??
			item.dept ??
			item.category ??
			item.status ??
			item.date ??
			item._id;

		const valueCandidate =
			item.value ??
			item.count ??
			item.total ??
			item.amount ??
			item.rate ??
			item.percentage ??
			item.score ??
			item.employees ??
			item.present;

		const numValue = Number(valueCandidate);
		if (
			labelCandidate !== undefined &&
			labelCandidate !== null &&
			Number.isFinite(numValue)
		) {
			points.push({
				label: String(labelCandidate),
				value: numValue,
			});
		}
	}
	return points;
};

const normalizeAnalyticsPayload = (responseData: unknown): NormalizedAnalytics => {
	const root = isRecord(responseData) ? responseData : {};
	const level1 = isRecord(root.data) ? root.data : root;
	const payload = isRecord(level1.analytics)
		? level1.analytics
		: isRecord(level1.summary)
			? level1.summary
			: level1;

	const kpis: AnalyticsKpi[] = [];
	const sections: AnalyticsSection[] = [];
	let trendSeries: { title: string; points: AnalyticsChartPoint[] } | null = null;
	let breakdownSeries: { title: string; points: AnalyticsChartPoint[] } | null = null;
	let reviews: PerformanceReviewRecord[] = [];

	const processObjectMetrics = (obj: UnknownRecord, prefix = ""): AnalyticsKpi[] => {
		const list: AnalyticsKpi[] = [];
		for (const [key, val] of Object.entries(obj)) {
			if (IGNORED_META_KEYS.has(key)) continue;
			if (typeof val === "number" || (typeof val === "string" && val.trim() !== "")) {
				list.push({
					key: prefix ? `${prefix}.${key}` : key,
					rawKey: key,
					label: humanizeKey(key),
					value: val,
				});
			}
		}
		return list;
	};

	for (const [key, val] of Object.entries(payload)) {
		if (IGNORED_META_KEYS.has(key)) continue;

		if (typeof val === "number" || (typeof val === "string" && val.trim() !== "")) {
			kpis.push({
				key,
				rawKey: key,
				label: humanizeKey(key),
				value: val,
			});
			continue;
		}

		if (Array.isArray(val)) {
			const lowerKey = key.toLowerCase();
			if (lowerKey.includes("review")) {
				reviews = val
					.map((item, idx) => normalizeReview(item, idx))
					.filter((r): r is PerformanceReviewRecord => Boolean(r));
				continue;
			}

			const points = extractChartPoints(val);
			if (points.length > 0) {
				if (
					!trendSeries &&
					(lowerKey.includes("trend") ||
						lowerKey.includes("month") ||
						lowerKey.includes("history") ||
						lowerKey.includes("timeline") ||
						lowerKey.includes("growth") ||
						lowerKey.includes("period"))
				) {
					trendSeries = { title: humanizeKey(key), points };
				} else if (!breakdownSeries) {
					breakdownSeries = { title: humanizeKey(key), points };
				} else if (!trendSeries) {
					trendSeries = { title: humanizeKey(key), points };
				}
			}
			continue;
		}

		if (isRecord(val)) {
			const nestedMetrics = processObjectMetrics(val, key);

			// Check for nested arrays inside domain sections (e.g. performance.reviews or workforce.byDepartment)
			for (const [subKey, subVal] of Object.entries(val)) {
				if (!Array.isArray(subVal)) continue;
				const lowerSub = subKey.toLowerCase();
				if (lowerSub.includes("review") && reviews.length === 0) {
					reviews = subVal
						.map((item, idx) => normalizeReview(item, idx))
						.filter((r): r is PerformanceReviewRecord => Boolean(r));
					continue;
				}
				const points = extractChartPoints(subVal);
				if (points.length > 0) {
					if (
						!trendSeries &&
						(lowerSub.includes("trend") ||
							lowerSub.includes("month") ||
							lowerSub.includes("period"))
					) {
						trendSeries = {
							title: `${humanizeKey(key)} · ${humanizeKey(subKey)}`,
							points,
						};
					} else if (!breakdownSeries) {
						breakdownSeries = {
							title: `${humanizeKey(key)} · ${humanizeKey(subKey)}`,
							points,
						};
					}
				}
			}

			if (nestedMetrics.length > 0) {
				sections.push({
					id: key,
					title: humanizeKey(key),
					metrics: nestedMetrics,
				});
			}
		}
	}

	// If top-level had no scalar KPIs, promote the first metric from each section as headline KPIs
	if (kpis.length === 0 && sections.length > 0) {
		for (const section of sections) {
			if (section.metrics[0]) {
				kpis.push({
					...section.metrics[0],
					label: `${section.title}: ${section.metrics[0].label}`,
				});
			}
		}
	}

	return {
		kpis,
		sections,
		trendSeries,
		breakdownSeries,
		reviews,
		raw: payload,
	};
};

export const useAnalyticsStore = create<AnalyticsState>((set, get) => ({
	analytics: null,
	sessionReviews: [],
	isLoading: false,
	isSubmitting: false,
	error: null,
	lastUpdatedAt: null,

	clearError: () => set({ error: null }),

	fetchAnalytics: async () => {
		set({ isLoading: true, error: null });
		try {
			const response = await api.get("/analytics", getOrgConfig());
			const normalized = normalizeAnalyticsPayload(response.data);
			set({
				analytics: normalized,
				isLoading: false,
				error: null,
				lastUpdatedAt: new Date().toISOString(),
			});
			return normalized;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to fetch analytics data"),
				isLoading: false,
			});
			return null;
		}
	},

	recordPerformanceReview: async (payload, meta) => {
		set({ isSubmitting: true, error: null });
		try {
			const cleanPayload: RecordPerformanceReviewPayload = {
				employeeId: payload.employeeId.trim(),
				departmentId: payload.departmentId.trim(),
				period: payload.period.trim(),
			};

			const response = await api.post(
				"/analytics/performance-reviews",
				cleanPayload,
				getOrgConfig(),
			);

			const root = isRecord(response.data) ? response.data : {};
			const returned = normalizeReview(root.data ?? root, 0);

			const recordedItem: PerformanceReviewRecord = returned || {
				id: `local-${Date.now()}`,
				employeeId: cleanPayload.employeeId,
				employeeName: meta?.employeeName,
				departmentId: cleanPayload.departmentId,
				departmentName: meta?.departmentName,
				period: cleanPayload.period,
				status: "Recorded",
				createdAt: new Date().toISOString(),
			};

			if (!recordedItem.employeeName && meta?.employeeName) {
				recordedItem.employeeName = meta.employeeName;
			}
			if (!recordedItem.departmentName && meta?.departmentName) {
				recordedItem.departmentName = meta.departmentName;
			}

			set((state) => ({
				sessionReviews: [
					recordedItem,
					...state.sessionReviews.filter((r) => r.id !== recordedItem.id),
				],
				isSubmitting: false,
				error: null,
			}));

			// Refresh analytics in background so aggregate counts stay up to date
			void get().fetchAnalytics();
			return true;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to record performance review"),
				isSubmitting: false,
			});
			return false;
		}
	},
}));
