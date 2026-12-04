import { useCallback, useEffect, useMemo, useState } from "react";
import {
	Activity,
	AlertCircle,
	Award,
	BarChart3,
	Building2,
	Calendar,
	CheckCircle2,
	Download,
	Layers,
	Loader2,
	Plus,
	RefreshCw,
	Search,
	TrendingUp,
	Users,
} from "lucide-react";
import {
	useAnalyticsStore,
	type AnalyticsKpi,
	type RecordPerformanceReviewPayload,
} from "../../store/useAnalyticsStore";
import { useEmployeeStore } from "../../store/useEmployeeStore";
import { useTicketStore } from "../../store/useTicketStore";
import { useAuthStore } from "../../store/useAuthStore";
import { isHrOrAdminUser } from "../../utils/auth";
import {
	RecordPerformanceReviewModal,
	type ReviewableEmployee,
} from "./components/RecordPerformanceReviewModal";

type ToastState = {
	type: "success" | "error";
	message: string;
} | null;

const BAR_COLORS = [
	"bg-[#4A1D96]",
	"bg-[#7C3AED]",
	"bg-indigo-500",
	"bg-emerald-500",
	"bg-amber-500",
	"bg-sky-500",
];

const KPI_TONES = [
	{ bg: "bg-[#F3EEFF]", text: "text-[#4A1D96]", icon: Users },
	{ bg: "bg-emerald-50", text: "text-emerald-600", icon: TrendingUp },
	{ bg: "bg-indigo-50", text: "text-indigo-600", icon: Activity },
	{ bg: "bg-amber-50", text: "text-amber-600", icon: Award },
];

const formatMetricValue = (kpi: AnalyticsKpi): string => {
	if (typeof kpi.value === "string") return kpi.value;
	const lower = kpi.rawKey.toLowerCase();
	if (
		lower.includes("rate") ||
		lower.includes("percent") ||
		lower.includes("pct")
	) {
		return `${kpi.value % 1 === 0 ? kpi.value : kpi.value.toFixed(1)}%`;
	}
	if (
		lower.includes("payroll") ||
		lower.includes("salary") ||
		lower.includes("cost") ||
		lower.includes("amount") ||
		lower.includes("budget")
	) {
		return kpi.value.toLocaleString();
	}
	return kpi.value.toLocaleString();
};

const formatDateShort = (dateStr?: string): string => {
	if (!dateStr) return "-";
	const d = new Date(dateStr);
	if (Number.isNaN(d.getTime())) return dateStr;
	return d.toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
		year: "numeric",
	});
};

export default function Analytics() {
	const { user, isAdmin } = useAuthStore();
	const canRecordReview = isAdmin || isHrOrAdminUser(user);

	const {
		analytics,
		sessionReviews,
		isLoading,
		isSubmitting,
		error,
		lastUpdatedAt,
		fetchAnalytics,
		recordPerformanceReview,
		clearError,
	} = useAnalyticsStore();

	const { employees, fetchEmployees } = useEmployeeStore();
	const { departments, fetchDepartments } = useTicketStore();

	const [showReviewModal, setShowReviewModal] = useState(false);
	const [reviewSearch, setReviewSearch] = useState("");
	const [toast, setToast] = useState<ToastState>(null);

	const showToast = useCallback((type: "success" | "error", message: string) => {
		setToast({ type, message });
	}, []);

	useEffect(() => {
		if (!toast) return;
		const timer = window.setTimeout(() => setToast(null), 3500);
		return () => window.clearTimeout(timer);
	}, [toast]);

	useEffect(() => {
		if (!error) return;
		const timer = window.setTimeout(() => clearError(), 4000);
		return () => window.clearTimeout(timer);
	}, [error, clearError]);

	const activeToast: ToastState =
		toast || (error ? { type: "error", message: error } : null);

	useEffect(() => {
		void fetchAnalytics();
		void fetchEmployees({ page: 1, limit: 1000 });
		void fetchDepartments();
	}, [fetchAnalytics, fetchEmployees, fetchDepartments]);

	const employeeMap = useMemo(() => {
		const map = new Map<string, string>();
		(employees as ReviewableEmployee[]).forEach((emp) => {
			const id = String(emp._id || emp.id || "");
			if (id && (emp.name || emp.email)) {
				map.set(id, emp.name || emp.email || id);
			}
		});
		return map;
	}, [employees]);

	const departmentMap = useMemo(() => {
		const map = new Map<string, string>();
		departments.forEach((dept) => {
			map.set(dept.id, dept.name);
		});
		return map;
	}, [departments]);

	const mergedReviews = useMemo(() => {
		const fromApi = analytics?.reviews || [];
		const seen = new Set(fromApi.map((r) => r.id));
		const combined = [
			...fromApi,
			...sessionReviews.filter((r) => !seen.has(r.id)),
		];
		const q = reviewSearch.trim().toLowerCase();
		if (!q) return combined;
		return combined.filter((item) => {
			const empName =
				item.employeeName || employeeMap.get(item.employeeId) || item.employeeId;
			const deptName =
				item.departmentName ||
				departmentMap.get(item.departmentId) ||
				item.departmentId;
			return [empName, deptName, item.period, item.status]
				.filter(Boolean)
				.join(" ")
				.toLowerCase()
				.includes(q);
		});
	}, [analytics?.reviews, sessionReviews, reviewSearch, employeeMap, departmentMap]);

	const headlineKpis: AnalyticsKpi[] = useMemo(() => {
		if (analytics && analytics.kpis.length > 0) {
			return analytics.kpis.slice(0, 8);
		}
		// Fallback summary cards so the page stays informative even when /analytics returns minimal keys
		return [
			{
				key: "employees",
				rawKey: "totalEmployees",
				label: "Total Employees",
				value: employees.length,
			},
			{
				key: "departments",
				rawKey: "departmentsCount",
				label: "Departments",
				value: departments.length,
			},
			{
				key: "reviews",
				rawKey: "performanceReviews",
				label: "Performance Reviews",
				value: mergedReviews.length,
			},
		];
	}, [analytics, employees.length, departments.length, mergedReviews.length]);

	const handleRefresh = async () => {
		const res = await fetchAnalytics();
		if (res) {
			showToast("success", "Analytics refreshed.");
		}
	};

	const handleRecordReview = async (
		payload: RecordPerformanceReviewPayload,
		meta: { employeeName?: string; departmentName?: string },
	) => {
		const success = await recordPerformanceReview(payload, meta);
		if (success) {
			setShowReviewModal(false);
			showToast("success", "Performance review recorded successfully.");
		}
	};

	const handleExportCsv = () => {
		const rows: string[][] = [["Category", "Metric", "Value"]];
		headlineKpis.forEach((kpi) => {
			rows.push(["Summary", kpi.label, formatMetricValue(kpi)]);
		});
		analytics?.sections.forEach((section) => {
			section.metrics.forEach((metric) => {
				rows.push([section.title, metric.label, formatMetricValue(metric)]);
			});
		});

		const csv = rows
			.map((row) =>
				row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
			)
			.join("\n");

		const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `hrm360-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
		document.body.appendChild(a);
		a.click();
		document.body.removeChild(a);
		URL.revokeObjectURL(url);
		showToast("success", "Analytics report exported.");
	};

	const trendPoints = analytics?.trendSeries?.points || [];
	const maxTrendValue = Math.max(1, ...trendPoints.map((p) => p.value));

	const breakdownPoints = analytics?.breakdownSeries?.points || [];
	const maxBreakdownValue = Math.max(1, ...breakdownPoints.map((p) => p.value));

	return (
		<div className="mx-auto max-w-[1440px] space-y-6 pb-10">
			{/* Toast Notification */}
			{activeToast && (
				<div
					className={`fixed right-4 top-20 z-[70] flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-xl animate-in fade-in slide-in-from-top-2 duration-150 ${
						activeToast.type === "success" ? "bg-emerald-600" : "bg-rose-600"
					}`}
				>
					{activeToast.type === "success" ? (
						<CheckCircle2 size={17} />
					) : (
						<AlertCircle size={17} />
					)}
					<span>{activeToast.message}</span>
				</div>
			)}

			{/* Page Header */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
				<div>
					<div className="flex items-center gap-2">
						<h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
							Analytics & Insights
						</h1>
						{lastUpdatedAt && (
							<span className="hidden sm:inline-flex items-center rounded-full bg-[#F3EEFF] px-2.5 py-0.5 text-[11px] font-medium text-[#5B21B6]">
								Updated {new Date(lastUpdatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
							</span>
						)}
					</div>
					<p className="mt-1 text-sm text-gray-500">
						Organization workforce metrics, departmental trends, and HR performance reviews
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2.5">
					<button
						type="button"
						onClick={() => void handleRefresh()}
						disabled={isLoading}
						aria-label="Refresh analytics"
						className="h-10 w-10 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 flex items-center justify-center transition-colors disabled:opacity-50"
					>
						<RefreshCw size={16} className={isLoading ? "animate-spin" : ""} />
					</button>

					<button
						type="button"
						onClick={handleExportCsv}
						className="h-10 px-3.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium inline-flex items-center gap-2 transition-colors"
					>
						<Download size={15} />
						<span className="hidden sm:inline">Export CSV</span>
					</button>

					{canRecordReview && (
						<button
							type="button"
							onClick={() => setShowReviewModal(true)}
							className="h-10 px-4 sm:px-5 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm shadow-[#4A1D96]/20 transition-colors"
						>
							<Plus size={16} />
							Record Review
						</button>
					)}
				</div>
			</div>

			{/* Loading State */}
			{isLoading && !analytics ? (
				<div className="rounded-2xl border border-gray-100 bg-white py-24 flex flex-col items-center justify-center">
					<Loader2 size={30} className="animate-spin text-[#4A1D96]" />
					<p className="mt-3 text-sm text-gray-500">
						Loading organization analytics...
					</p>
				</div>
			) : (
				<>
					{/* Headline KPI Strip */}
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
						{headlineKpis.map((kpi, idx) => {
							const tone = KPI_TONES[idx % KPI_TONES.length];
							const Icon = tone.icon;
							return (
								<div
									key={kpi.key}
									className="rounded-2xl border border-gray-100 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.02)] hover:border-purple-200/70 transition-all"
								>
									<div className="flex items-center justify-between gap-2">
										<p className="text-xs font-semibold text-gray-500 truncate">
											{kpi.label}
										</p>
										<span
											className={`w-9 h-9 rounded-xl ${tone.bg} ${tone.text} flex items-center justify-center shrink-0`}
										>
											<Icon size={17} />
										</span>
									</div>
									<p className="mt-3 text-2xl sm:text-3xl font-bold text-gray-900 tabular-nums truncate">
										{formatMetricValue(kpi)}
									</p>
								</div>
							);
						})}
					</div>

					{/* Charts Row (when trend or breakdown series exist) */}
					{(trendPoints.length > 0 || breakdownPoints.length > 0) && (
						<div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
							{trendPoints.length > 0 && (
								<div
									className={`${
										breakdownPoints.length > 0
											? "lg:col-span-7"
											: "lg:col-span-12"
									} rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.02)]`}
								>
									<div className="flex items-center justify-between gap-2 mb-6">
										<div>
											<h2 className="text-base font-semibold text-gray-900">
												{analytics?.trendSeries?.title || "Trends"}
											</h2>
											<p className="text-xs text-gray-500 mt-0.5">
												Period-by-period performance overview
											</p>
										</div>
										<span className="w-9 h-9 rounded-xl bg-[#F3EEFF] text-[#4A1D96] flex items-center justify-center">
											<BarChart3 size={17} />
										</span>
									</div>

									<div className="h-56 flex items-end gap-2 sm:gap-3 pt-6">
										{trendPoints.slice(0, 12).map((point, idx) => {
											const heightPct = Math.max(
												6,
												Math.round((point.value / maxTrendValue) * 100),
											);
											return (
												<div
													key={`${point.label}-${idx}`}
													className="flex-1 min-w-0 flex flex-col items-center justify-end h-full group"
												>
													<span className="mb-1.5 text-[11px] font-semibold text-gray-600 opacity-80 group-hover:opacity-100 group-hover:text-[#4A1D96] transition-colors tabular-nums">
														{point.value.toLocaleString()}
													</span>
													<div className="w-full max-w-[44px] h-full flex items-end">
														<div
															className="w-full rounded-t-xl bg-gradient-to-t from-[#4A1D96] to-[#8B5CF6] group-hover:from-[#3d177d] group-hover:to-[#7C3AED] transition-all duration-300"
															style={{ height: `${heightPct}%` }}
														/>
													</div>
													<span className="mt-2 text-[11px] font-medium text-gray-500 truncate max-w-full">
														{point.label}
													</span>
												</div>
											);
										})}
									</div>
								</div>
							)}

							{breakdownPoints.length > 0 && (
								<div
									className={`${
										trendPoints.length > 0
											? "lg:col-span-5"
											: "lg:col-span-12"
									} rounded-2xl border border-gray-100 bg-white p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.02)]`}
								>
									<div className="flex items-center justify-between gap-2 mb-5">
										<div>
											<h2 className="text-base font-semibold text-gray-900">
												{analytics?.breakdownSeries?.title || "Distribution"}
											</h2>
											<p className="text-xs text-gray-500 mt-0.5">
												Breakdown across categories
											</p>
										</div>
										<span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
											<Layers size={17} />
										</span>
									</div>

									<div className="space-y-4">
										{breakdownPoints.slice(0, 8).map((point, idx) => {
											const widthPct = Math.max(
												4,
												Math.round((point.value / maxBreakdownValue) * 100),
											);
											return (
												<div key={`${point.label}-${idx}`}>
													<div className="flex items-center justify-between text-xs mb-1.5">
														<span className="font-medium text-gray-700 truncate pr-3">
															{point.label}
														</span>
														<span className="font-semibold text-gray-900 tabular-nums shrink-0">
															{point.value.toLocaleString()}
														</span>
													</div>
													<div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
														<div
															className={`h-full rounded-full transition-all duration-300 ${BAR_COLORS[idx % BAR_COLORS.length]}`}
															style={{ width: `${widthPct}%` }}
														/>
													</div>
												</div>
											);
										})}
									</div>
								</div>
							)}
						</div>
					)}

					{/* Nested Domain Sections (Workforce, Attendance, Payroll, Leave, etc.) */}
					{analytics && analytics.sections.length > 0 && (
						<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
							{analytics.sections.map((section) => (
								<div
									key={section.id}
									className="rounded-2xl border border-gray-100 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.02)]"
								>
									<h3 className="text-sm font-semibold text-gray-900 pb-3 border-b border-gray-100 flex items-center gap-2">
										<span className="w-2 h-2 rounded-full bg-[#6D28D9]" />
										{section.title}
									</h3>
									<dl className="mt-3 space-y-2.5">
										{section.metrics.map((metric) => (
											<div
												key={metric.key}
												className="flex items-center justify-between gap-3 text-sm"
											>
												<dt className="text-gray-500 truncate">
													{metric.label}
												</dt>
												<dd className="font-semibold text-gray-900 tabular-nums shrink-0">
													{formatMetricValue(metric)}
												</dd>
											</div>
										))}
									</dl>
								</div>
							))}
						</div>
					)}

					{/* Performance Reviews Section */}
					<div className="rounded-2xl border border-gray-100 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.02)] overflow-hidden">
						<div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
							<div>
								<h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
									<Award size={18} className="text-[#4A1D96]" />
									Performance Reviews
								</h2>
								<p className="text-xs text-gray-500 mt-0.5">
									Reviews recorded for employees across departments and review periods
								</p>
							</div>

							<div className="flex items-center gap-2.5">
								<div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50/70 px-3 h-10 focus-within:bg-white focus-within:border-[#6D28D9] w-full sm:w-64">
									<Search size={15} className="text-gray-400 shrink-0" />
									<input
										type="text"
										value={reviewSearch}
										onChange={(e) => setReviewSearch(e.target.value)}
										placeholder="Search employee or period..."
										className="w-full bg-transparent text-xs sm:text-sm text-gray-800 placeholder:text-gray-400 outline-none"
									/>
								</div>
								{canRecordReview && (
									<button
										type="button"
										onClick={() => setShowReviewModal(true)}
										className="shrink-0 h-10 px-3.5 rounded-xl bg-[#F3EEFF] hover:bg-[#E9DFFF] text-[#4A1D96] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
									>
										<Plus size={14} />
										Add
									</button>
								)}
							</div>
						</div>

						{mergedReviews.length === 0 ? (
							<div className="py-14 px-6 text-center">
								<div className="w-12 h-12 rounded-2xl bg-[#F3EEFF] text-[#4A1D96] flex items-center justify-center mx-auto mb-3">
									<Award size={22} />
								</div>
								<p className="text-sm font-semibold text-gray-800">
									No performance reviews recorded yet
								</p>
								<p className="mt-1 text-xs text-gray-500 max-w-sm mx-auto">
									{canRecordReview
										? "Record an employee performance review to start tracking review cycles in analytics."
										: "Performance reviews recorded by HR will appear here."}
								</p>
								{canRecordReview && (
									<button
										type="button"
										onClick={() => setShowReviewModal(true)}
										className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] px-4 py-2 text-xs font-semibold text-white transition-colors"
									>
										<Plus size={14} />
										Record Performance Review
									</button>
								)}
							</div>
						) : (
							<div className="overflow-x-auto">
								<table className="w-full text-left border-collapse">
									<thead>
										<tr className="bg-[#FAFAFC] border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
											<th className="py-3.5 px-5">Employee</th>
											<th className="py-3.5 px-5">Department</th>
											<th className="py-3.5 px-5">Period</th>
											<th className="py-3.5 px-5">Status</th>
											<th className="py-3.5 px-5">Recorded</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-gray-100 text-sm">
										{mergedReviews.map((review) => {
											const empLabel =
												review.employeeName ||
												employeeMap.get(review.employeeId) ||
												review.employeeId;
											const deptLabel =
												review.departmentName ||
												departmentMap.get(review.departmentId) ||
												review.departmentId;
											return (
												<tr
													key={review.id}
													className="hover:bg-gray-50/70 transition-colors"
												>
													<td className="py-3.5 px-5 font-medium text-gray-900">
														{empLabel}
													</td>
													<td className="py-3.5 px-5 text-gray-600">
														<span className="inline-flex items-center gap-1.5">
															<Building2 size={13} className="text-gray-400" />
															{deptLabel}
														</span>
													</td>
													<td className="py-3.5 px-5">
														<span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3EEFF] px-2.5 py-1 text-xs font-semibold text-[#4A1D96]">
															<Calendar size={12} />
															{review.period}
														</span>
													</td>
													<td className="py-3.5 px-5">
														<span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
															{review.status || "Recorded"}
														</span>
													</td>
													<td className="py-3.5 px-5 text-xs text-gray-500">
														{formatDateShort(review.createdAt)}
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						)}
					</div>
				</>
			)}

			{/* Record Performance Review Modal */}
			{showReviewModal && (
				<RecordPerformanceReviewModal
					employees={employees as ReviewableEmployee[]}
					departments={departments}
					isSubmitting={isSubmitting}
					onClose={() => setShowReviewModal(false)}
					onSubmit={handleRecordReview}
				/>
			)}
		</div>
	);
}
