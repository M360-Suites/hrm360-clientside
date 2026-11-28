import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Search, UserPlus, XCircle } from "lucide-react";
import type { TicketItem } from "../../../store/useTicketStore";
import { getInitials } from "../utils";

export interface AssignableEmployee {
	_id?: string;
	id?: string;
	name?: string;
	email?: string;
	role?: string;
}

interface AssignTicketModalProps {
	ticket: TicketItem;
	employees: AssignableEmployee[];
	isSubmitting: boolean;
	onClose: () => void;
	onAssign: (employeeId: string) => Promise<void>;
}

export const AssignTicketModal = ({
	ticket,
	employees,
	isSubmitting,
	onClose,
	onAssign,
}: AssignTicketModalProps) => {
	const [search, setSearch] = useState("");
	const [selectedEmployeeId, setSelectedEmployeeId] = useState(
		ticket.assignedTo?.id || "",
	);
	const [manualEmployeeId, setManualEmployeeId] = useState("");

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !isSubmitting) onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isSubmitting, onClose]);

	const filteredEmployees = useMemo(() => {
		const q = search.trim().toLowerCase();
		if (!q) return employees;
		return employees.filter((emp) => {
			const name = (emp.name || "").toLowerCase();
			const email = (emp.email || "").toLowerCase();
			const role = (emp.role || "").toLowerCase();
			return name.includes(q) || email.includes(q) || role.includes(q);
		});
	}, [employees, search]);

	const resolvedEmployeeId =
		employees.length > 0 ? selectedEmployeeId : manualEmployeeId.trim();

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!resolvedEmployeeId) return;
		await onAssign(resolvedEmployeeId);
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[3px] p-4"
			onClick={() => !isSubmitting && onClose()}
		>
			<div
				className="relative w-full max-w-[480px] rounded-2xl border border-gray-100 bg-white p-6 sm:p-7 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.18)] animate-in fade-in zoom-in-95 duration-150"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="flex items-start justify-between gap-3">
					<div className="flex items-center gap-3">
						<div className="w-10 h-10 rounded-xl bg-[#F3EEFF] text-[#4A1D96] flex items-center justify-center shrink-0">
							<UserPlus size={19} />
						</div>
						<div className="min-w-0">
							<h2 className="text-lg font-semibold text-gray-900">
								Assign Ticket
							</h2>
							<p className="text-xs text-gray-500 mt-0.5 truncate max-w-[260px]">
								{ticket.ticketNumber} · {ticket.subject}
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

				<form onSubmit={handleSubmit} className="mt-5 space-y-4">
					{employees.length > 0 ? (
						<>
							<div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50/70 px-3 h-10 focus-within:bg-white focus-within:border-[#5B21B6] focus-within:ring-2 focus-within:ring-[#5B21B6]/10">
								<Search size={15} className="text-gray-400 shrink-0" />
								<input
									type="text"
									value={search}
									onChange={(e) => setSearch(e.target.value)}
									placeholder="Search employees by name, email, or role..."
									className="w-full bg-transparent text-sm text-gray-800 placeholder:text-gray-400 outline-none"
								/>
							</div>

							<div className="max-h-64 overflow-y-auto space-y-1.5 pr-0.5">
								{filteredEmployees.length === 0 ? (
									<p className="py-8 text-center text-xs text-gray-400">
										No employees match &ldquo;{search}&rdquo;.
									</p>
								) : (
									filteredEmployees.map((emp) => {
										const empId = String(emp._id || emp.id || "");
										if (!empId) return null;
										const isSelected = selectedEmployeeId === empId;
										return (
											<button
												key={empId}
												type="button"
												onClick={() => setSelectedEmployeeId(empId)}
												className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
													isSelected
														? "border-[#8B5CF6] bg-[#F5F1FF]"
														: "border-gray-100 bg-white hover:bg-gray-50"
												}`}
											>
												<div className="flex items-center gap-3 min-w-0">
													<div
														className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
															isSelected
																? "bg-[#4A1D96] text-white"
																: "bg-indigo-50 text-[#4A1D96]"
														}`}
													>
														{getInitials(emp.name || emp.email)}
													</div>
													<div className="min-w-0">
														<p className="text-sm font-semibold text-gray-900 truncate">
															{emp.name || "Employee"}
														</p>
														<p className="text-xs text-gray-500 truncate">
															{[emp.role, emp.email]
																.filter(Boolean)
																.join(" · ")}
														</p>
													</div>
												</div>
												{isSelected && (
													<span className="w-5 h-5 rounded-full bg-[#4A1D96] text-white flex items-center justify-center shrink-0">
														<Check size={12} />
													</span>
												)}
											</button>
										);
									})
								)}
							</div>
						</>
					) : (
						<div>
							<label
								htmlFor="manual-employee-id"
								className="block text-xs font-semibold text-gray-700 mb-1.5"
							>
								Employee ID
							</label>
							<input
								id="manual-employee-id"
								type="text"
								value={manualEmployeeId}
								onChange={(e) => setManualEmployeeId(e.target.value)}
								placeholder="Enter employee ID to assign"
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							/>
						</div>
					)}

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
							disabled={isSubmitting || !resolvedEmployeeId}
							className="h-11 px-6 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
						>
							{isSubmitting && <Loader2 size={15} className="animate-spin" />}
							Assign Employee
						</button>
					</div>
				</form>
			</div>
		</div>
	);
};
