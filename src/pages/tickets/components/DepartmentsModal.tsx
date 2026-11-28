import { useEffect, useState } from "react";
import {
	Building2,
	Check,
	Crown,
	Loader2,
	Plus,
	Users,
	XCircle,
} from "lucide-react";
import type {
	AssignDeptEmployeesPayload,
	AssignDeptLeadPayload,
	CreateDepartmentPayload,
	TicketDepartment,
} from "../../../store/useTicketStore";
import type { AssignableEmployee } from "./AssignTicketModal";
import { getInitials } from "../utils";

interface DepartmentsModalProps {
	departments: TicketDepartment[];
	employees: AssignableEmployee[];
	isSubmitting: boolean;
	onClose: () => void;
	onCreateDepartment: (payload: CreateDepartmentPayload) => Promise<void>;
	onAssignEmployees: (payload: AssignDeptEmployeesPayload) => Promise<void>;
	onAssignLead: (payload: AssignDeptLeadPayload) => Promise<void>;
}

export const DepartmentsModal = ({
	departments,
	employees,
	isSubmitting,
	onClose,
	onCreateDepartment,
	onAssignEmployees,
	onAssignLead,
}: DepartmentsModalProps) => {
	const [name, setName] = useState("");
	const [leadId, setLeadId] = useState("");
	const [selectedDeptId, setSelectedDeptId] = useState<string>(
		departments[0]?.id || "",
	);
	const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<string[]>([]);
	const [newLeadId, setNewLeadId] = useState("");
	const [activeTab, setActiveTab] = useState<"create" | "manage">(
		departments.length === 0 ? "create" : "manage",
	);

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !isSubmitting) onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isSubmitting, onClose]);

	const activeDept =
		departments.find((d) => d.id === selectedDeptId) || departments[0] || null;

	const handleCreate = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!name.trim()) return;
		await onCreateDepartment({
			name: name.trim(),
			lead: leadId || undefined,
		});
		setName("");
		setLeadId("");
	};

	const toggleEmployee = (empId: string) => {
		setSelectedEmployeeIds((prev) =>
			prev.includes(empId)
				? prev.filter((id) => id !== empId)
				: [...prev, empId],
		);
	};

	const handleAssignEmployees = async () => {
		if (!activeDept || selectedEmployeeIds.length === 0) return;
		await onAssignEmployees({
			deptId: activeDept.id,
			employeeIds: selectedEmployeeIds,
		});
		setSelectedEmployeeIds([]);
	};

	const handleAssignLead = async () => {
		if (!activeDept || !newLeadId) return;
		await onAssignLead({
			deptId: activeDept.id,
			employeeId: newLeadId,
		});
		setNewLeadId("");
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[3px] p-4"
			onClick={() => !isSubmitting && onClose()}
		>
			<div
				className="relative w-full max-w-[580px] max-h-[90dvh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-6 sm:p-7 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.18)] animate-in fade-in zoom-in-95 duration-150"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="flex items-start justify-between gap-3">
					<div className="flex items-center gap-3">
						<div className="w-10 h-10 rounded-xl bg-[#F3EEFF] text-[#4A1D96] flex items-center justify-center shrink-0">
							<Building2 size={20} />
						</div>
						<div>
							<h2 className="text-lg font-semibold text-gray-900">
								Departments
							</h2>
							<p className="text-xs text-gray-500 mt-0.5">
								Create departments, assign leads, and add team members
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

				{/* Tabs */}
				<div className="mt-5 flex gap-2 border-b border-gray-100 pb-3">
					<button
						type="button"
						onClick={() => setActiveTab("create")}
						className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
							activeTab === "create"
								? "bg-[#4A1D96] text-white"
								: "bg-gray-100 text-gray-600 hover:bg-gray-200/70"
						}`}
					>
						<Plus size={14} />
						Create Department
					</button>
					<button
						type="button"
						onClick={() => setActiveTab("manage")}
						className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
							activeTab === "manage"
								? "bg-[#4A1D96] text-white"
								: "bg-gray-100 text-gray-600 hover:bg-gray-200/70"
						}`}
					>
						<Users size={14} />
						Manage ({departments.length})
					</button>
				</div>

				{activeTab === "create" ? (
					<form onSubmit={handleCreate} className="mt-5 space-y-4">
						<div>
							<label
								htmlFor="dept-name-input"
								className="block text-xs font-semibold text-gray-700 mb-1.5"
							>
								Department Name <span className="text-rose-500">*</span>
							</label>
							<input
								id="dept-name-input"
								type="text"
								autoFocus
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="e.g. IT Support, Human Resources, Finance"
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							/>
						</div>

						<div>
							<label
								htmlFor="dept-lead-select"
								className="block text-xs font-semibold text-gray-700 mb-1.5"
							>
								Department Lead{" "}
								<span className="font-normal text-gray-400">(optional)</span>
							</label>
							<select
								id="dept-lead-select"
								value={leadId}
								onChange={(e) => setLeadId(e.target.value)}
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							>
								<option value="">Select department lead</option>
								{employees.map((emp) => {
									const empId = String(emp._id || emp.id || "");
									if (!empId) return null;
									return (
										<option key={empId} value={empId}>
											{emp.name || emp.email} {emp.role ? `(${emp.role})` : ""}
										</option>
									);
								})}
							</select>
						</div>

						<div className="flex justify-end pt-2">
							<button
								type="submit"
								disabled={isSubmitting || !name.trim()}
								className="h-11 px-6 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
							>
								{isSubmitting && <Loader2 size={15} className="animate-spin" />}
								Create Department
							</button>
						</div>
					</form>
				) : departments.length === 0 ? (
					<div className="py-12 text-center">
						<p className="text-sm font-medium text-gray-700">
							No departments yet
						</p>
						<p className="mt-1 text-xs text-gray-400">
							Create your first department to route support tickets.
						</p>
						<button
							type="button"
							onClick={() => setActiveTab("create")}
							className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F3EEFF] px-4 py-2 text-xs font-semibold text-[#4A1D96]"
						>
							<Plus size={14} />
							Create Department
						</button>
					</div>
				) : (
					<div className="mt-5 space-y-5">
						<div>
							<label
								htmlFor="manage-dept-select"
								className="block text-xs font-semibold text-gray-700 mb-1.5"
							>
								Select Department
							</label>
							<select
								id="manage-dept-select"
								value={activeDept?.id || ""}
								onChange={(e) => {
									setSelectedDeptId(e.target.value);
									setSelectedEmployeeIds([]);
									setNewLeadId("");
								}}
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-[#5B21B6]"
							>
								{departments.map((dept) => (
									<option key={dept.id} value={dept.id}>
										{dept.name}
									</option>
								))}
							</select>
						</div>

						{activeDept && (
							<>
								{/* Assign Lead (PATCH /dept) */}
								<div className="rounded-xl border border-gray-100 bg-[#FAFAFC] p-4 space-y-3">
									<div className="flex items-center justify-between">
										<span className="text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5">
											<Crown size={14} className="text-amber-500" />
											Department Lead
										</span>
										<span className="text-xs text-gray-500">
											Current:{" "}
											<strong className="text-gray-800">
												{activeDept.lead?.name || "Unassigned"}
											</strong>
										</span>
									</div>
									<div className="flex items-center gap-2">
										<select
											value={newLeadId}
											onChange={(e) => setNewLeadId(e.target.value)}
											className="flex-1 h-10 rounded-xl border border-gray-200 bg-white px-3 text-xs text-gray-800 outline-none"
										>
											<option value="">Choose new lead...</option>
											{employees.map((emp) => {
												const empId = String(emp._id || emp.id || "");
												if (!empId) return null;
												return (
													<option key={empId} value={empId}>
														{emp.name || emp.email}
													</option>
												);
											})}
										</select>
										<button
											type="button"
											onClick={() => void handleAssignLead()}
											disabled={isSubmitting || !newLeadId}
											className="h-10 px-4 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-xs font-semibold disabled:opacity-50"
										>
											Set Lead
										</button>
									</div>
								</div>

								{/* Assign Employees (PUT /dept) */}
								<div className="rounded-xl border border-gray-100 bg-[#FAFAFC] p-4 space-y-3">
									<div className="flex items-center justify-between">
										<span className="text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5">
											<Users size={14} className="text-[#4A1D96]" />
											Add Employees to {activeDept.name}
										</span>
										<span className="text-xs text-gray-500">
											{selectedEmployeeIds.length} selected
										</span>
									</div>

									<div className="max-h-44 overflow-y-auto space-y-1.5">
										{employees.map((emp) => {
											const empId = String(emp._id || emp.id || "");
											if (!empId) return null;
											const checked = selectedEmployeeIds.includes(empId);
											return (
												<button
													key={empId}
													type="button"
													onClick={() => toggleEmployee(empId)}
													className={`w-full flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
														checked
															? "border-[#8B5CF6] bg-[#F5F1FF]"
															: "border-gray-200/80 bg-white hover:bg-gray-50"
													}`}
												>
													<span className="flex items-center gap-2.5 min-w-0">
														<span className="w-7 h-7 rounded-full bg-indigo-50 text-[#4A1D96] font-bold flex items-center justify-center text-[10px] shrink-0">
															{getInitials(emp.name || emp.email)}
														</span>
														<span className="truncate font-medium text-gray-800">
															{emp.name || emp.email}
														</span>
													</span>
													{checked && (
														<span className="w-5 h-5 rounded-full bg-[#4A1D96] text-white flex items-center justify-center shrink-0">
															<Check size={11} />
														</span>
													)}
												</button>
											);
										})}
									</div>

									<div className="flex justify-end">
										<button
											type="button"
											onClick={() => void handleAssignEmployees()}
											disabled={
												isSubmitting || selectedEmployeeIds.length === 0
											}
											className="h-9 px-4 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-xs font-semibold disabled:opacity-50"
										>
											Assign Selected
										</button>
									</div>
								</div>
							</>
						)}
					</div>
				)}
			</div>
		</div>
	);
};
