import { useEffect, useState } from "react";
import { Award, Calendar, Loader2, XCircle } from "lucide-react";
import type { RecordPerformanceReviewPayload } from "../../../store/useAnalyticsStore";
import type { TicketDepartment } from "../../../store/useTicketStore";

export interface ReviewableEmployee {
	_id?: string;
	id?: string;
	name?: string;
	email?: string;
	role?: string;
	department?: string;
	deptId?: string;
}

interface RecordPerformanceReviewModalProps {
	employees: ReviewableEmployee[];
	departments: TicketDepartment[];
	isSubmitting: boolean;
	onClose: () => void;
	onSubmit: (
		payload: RecordPerformanceReviewPayload,
		meta: { employeeName?: string; departmentName?: string },
	) => Promise<void>;
}

const formatYearMonth = (date: Date): string => {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	return `${year}-${month}`;
};

const getRecentMonthPresets = () => {
	const now = new Date();
	return [0, 1, 2, 3].map((offset) => {
		const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
		return {
			value: formatYearMonth(d),
			label: d.toLocaleDateString(undefined, { month: "short", year: "numeric" }),
		};
	});
};

const PERIOD_PRESETS = getRecentMonthPresets();
const YYYY_MM_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export const RecordPerformanceReviewModal = ({
	employees,
	departments,
	isSubmitting,
	onClose,
	onSubmit,
}: RecordPerformanceReviewModalProps) => {
	const [employeeId, setEmployeeId] = useState("");
	const [departmentId, setDepartmentId] = useState(departments[0]?.id || "");
	const [period, setPeriod] = useState(PERIOD_PRESETS[0].value);
	const [useManualEmployee, setUseManualEmployee] = useState(
		employees.length === 0,
	);
	const [useManualDepartment, setUseManualDepartment] = useState(
		departments.length === 0,
	);
	const [validationError, setValidationError] = useState("");

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !isSubmitting) onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isSubmitting, onClose]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!employeeId.trim()) {
			setValidationError("Please select or enter an employee.");
			return;
		}
		if (!departmentId.trim()) {
			setValidationError("Please select or enter a department.");
			return;
		}
		if (!YYYY_MM_REGEX.test(period.trim())) {
			setValidationError("Period must be a valid month in YYYY-MM format.");
			return;
		}

		setValidationError("");
		const matchedEmp = employees.find(
			(emp) => String(emp._id || emp.id || "") === employeeId.trim(),
		);
		const matchedDept = departments.find(
			(dept) => dept.id === departmentId.trim(),
		);

		await onSubmit(
			{
				employeeId: employeeId.trim(),
				departmentId: departmentId.trim(),
				period: period.trim(),
			},
			{
				employeeName: matchedEmp?.name || matchedEmp?.email,
				departmentName: matchedDept?.name,
			},
		);
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[3px] p-4"
			onClick={() => !isSubmitting && onClose()}
		>
			<div
				className="relative w-full max-w-[520px] rounded-2xl border border-gray-100 bg-white p-6 sm:p-7 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.18)] animate-in fade-in zoom-in-95 duration-150"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="flex items-start justify-between gap-3">
					<div className="flex items-center gap-3">
						<div className="w-10 h-10 rounded-xl bg-[#F3EEFF] text-[#4A1D96] flex items-center justify-center shrink-0">
							<Award size={20} />
						</div>
						<div>
							<h2 className="text-lg font-semibold text-gray-900">
								Record Performance Review
							</h2>
							<p className="text-xs text-gray-500 mt-0.5">
								Log a completed HR performance review for analytics tracking
							</p>
						</div>
					</div>
					<button
						type="button"
						onClick={onClose}
						disabled={isSubmitting}
						className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EEFF] px-3 py-1 text-xs font-medium text-[#6D28D9] hover:bg-[#E9DFFF] transition-colors disabled:opacity-50"
					>
						Close
						<XCircle size={13} />
					</button>
				</div>

				<form onSubmit={handleSubmit} className="mt-6 space-y-4">
					{validationError && (
						<div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
							{validationError}
						</div>
					)}

					{/* Employee */}
					<div>
						<div className="flex items-center justify-between mb-1.5">
							<label
								htmlFor="review-employee"
								className="block text-xs font-semibold text-gray-700"
							>
								Employee <span className="text-rose-500">*</span>
							</label>
							{employees.length > 0 && (
								<button
									type="button"
									onClick={() => {
										setUseManualEmployee((prev) => !prev);
										setEmployeeId("");
									}}
									className="text-[11px] font-medium text-[#6D28D9] hover:underline"
								>
									{useManualEmployee ? "Choose from list" : "Enter ID manually"}
								</button>
							)}
						</div>

						{!useManualEmployee && employees.length > 0 ? (
							<select
								id="review-employee"
								value={employeeId}
								onChange={(e) => {
									const nextEmpId = e.target.value;
									setEmployeeId(nextEmpId);
									if (validationError) setValidationError("");
									// Auto-fill department if employee record carries a matching department
									const matched = employees.find(
										(emp) => String(emp._id || emp.id || "") === nextEmpId,
									);
									if (matched) {
										const empDeptId = matched.deptId || matched.department;
										if (empDeptId) {
											const deptMatch = departments.find(
												(d) =>
													d.id === empDeptId ||
													d.name.toLowerCase() ===
														String(empDeptId).toLowerCase(),
											);
											if (deptMatch) {
												setDepartmentId(deptMatch.id);
												setUseManualDepartment(false);
											}
										}
									}
								}}
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							>
								<option value="">Select employee</option>
								{employees.map((emp) => {
									const id = String(emp._id || emp.id || "");
									if (!id) return null;
									return (
										<option key={id} value={id}>
											{emp.name || emp.email}{" "}
											{emp.role ? `— ${emp.role}` : ""}
										</option>
									);
								})}
							</select>
						) : (
							<input
								id="review-employee"
								type="text"
								value={employeeId}
								onChange={(e) => {
									const nextEmpId = e.target.value;
									setEmployeeId(nextEmpId);
									if (validationError) setValidationError("");
									// Auto-fill department if employee record carries a matching department
									const matched = employees.find(
										(emp) => String(emp._id || emp.id || "") === nextEmpId,
									);
									if (matched) {
										const empDeptId = matched.deptId || matched.department;
										if (empDeptId) {
											const deptMatch = departments.find(
												(d) =>
													d.id === empDeptId ||
													d.name.toLowerCase() ===
														String(empDeptId).toLowerCase(),
											);
											if (deptMatch) {
												setDepartmentId(deptMatch.id);
												setUseManualDepartment(false);
											}
										}
									}
								}}
								placeholder="Enter employee ID"
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							/>
						)}
					</div>

					{/* Department */}
					<div>
						<div className="flex items-center justify-between mb-1.5">
							<label
								htmlFor="review-department"
								className="block text-xs font-semibold text-gray-700"
							>
								Department <span className="text-rose-500">*</span>
							</label>
							{departments.length > 0 && (
								<button
									type="button"
									onClick={() => {
										setUseManualDepartment((prev) => !prev);
										if (useManualDepartment && departments[0]) {
											setDepartmentId(departments[0].id);
										}
									}}
									className="text-[11px] font-medium text-[#6D28D9] hover:underline"
								>
									{useManualDepartment
										? "Choose from list"
										: "Enter ID manually"}
								</button>
							)}
						</div>

						{!useManualDepartment && departments.length > 0 ? (
							<select
								id="review-department"
								value={departmentId}
								onChange={(e) => {
									setDepartmentId(e.target.value);
									if (validationError) setValidationError("");
								}}
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							>
								<option value="">Select department</option>
								{departments.map((dept) => (
									<option key={dept.id} value={dept.id}>
										{dept.name}
									</option>
								))}
							</select>
						) : (
							<input
								id="review-department"
								type="text"
								value={departmentId}
								onChange={(e) => {
									setDepartmentId(e.target.value);
									if (validationError) setValidationError("");
								}}
								placeholder="Enter department ID"
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							/>
						)}
					</div>

					{/* Period (YYYY-MM) */}
					<div>
						<label
							htmlFor="review-period"
							className="block text-xs font-semibold text-gray-700 mb-1.5"
						>
							Review Month (YYYY-MM) <span className="text-rose-500">*</span>
						</label>

						<div className="flex flex-wrap gap-1.5 mb-2.5">
							{PERIOD_PRESETS.map((preset) => {
								const active = period === preset.value;
								return (
									<button
										key={preset.value}
										type="button"
										onClick={() => {
											setPeriod(preset.value);
											if (validationError) setValidationError("");
										}}
										className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
											active
												? "border-[#5B21B6] bg-[#F3EEFF] text-[#4A1D96]"
												: "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
										}`}
									>
										{preset.label}
									</button>
								);
							})}
						</div>

						<div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 h-11 focus-within:border-[#5B21B6] focus-within:ring-2 focus-within:ring-[#5B21B6]/10">
							<Calendar size={15} className="text-gray-400 shrink-0" />
							<input
								id="review-period"
								type="month"
								value={period}
								onChange={(e) => {
									setPeriod(e.target.value);
									if (validationError) setValidationError("");
								}}
								className="w-full bg-transparent text-sm text-gray-900 outline-none"
							/>
						</div>
					</div>

					<div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
						<button
							type="button"
							onClick={onClose}
							disabled={isSubmitting}
							className="h-11 px-5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-sm font-medium text-gray-700 transition-colors disabled:opacity-50"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSubmitting}
							className="h-11 px-6 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
						>
							{isSubmitting && <Loader2 size={15} className="animate-spin" />}
							Record Review
						</button>
					</div>
				</form>
			</div>
		</div>
	);
};
