import { useEffect, useState } from "react";
import { Loader2, PencilLine, XCircle } from "lucide-react";
import type {
	TicketDepartment,
	TicketItem,
	UpdateTicketPayload,
} from "../../../store/useTicketStore";
import { TICKET_STATUSES } from "../utils";

interface UpdateTicketModalProps {
	ticket: TicketItem;
	departments: TicketDepartment[];
	isSubmitting: boolean;
	onClose: () => void;
	onSubmit: (payload: UpdateTicketPayload) => Promise<void>;
}

export const UpdateTicketModal = ({
	ticket,
	departments,
	isSubmitting,
	onClose,
	onSubmit,
}: UpdateTicketModalProps) => {
	const [status, setStatus] = useState(ticket.status || "Open");
	const [deptId, setDeptId] = useState(ticket.deptId || "");
	const [description, setDescription] = useState(ticket.description || "");
	const [useCustomDept, setUseCustomDept] = useState(
		departments.length === 0 ||
			(Boolean(ticket.deptId) &&
				!departments.some((d) => d.id === ticket.deptId)),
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
		if (!description.trim()) {
			setValidationError("Description cannot be empty.");
			return;
		}
		setValidationError("");
		await onSubmit({
			ticketId: ticket._id,
			status,
			description: description.trim(),
			deptId: deptId.trim() || undefined,
		});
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
							<PencilLine size={19} />
						</div>
						<div className="min-w-0">
							<h2 className="text-lg font-semibold text-gray-900">
								Update Ticket
							</h2>
							<p className="text-xs text-gray-500 mt-0.5 truncate max-w-[280px]">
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

				<form onSubmit={handleSubmit} className="mt-6 space-y-4">
					{validationError && (
						<div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
							{validationError}
						</div>
					)}

					<div>
						<label
							htmlFor="edit-ticket-status"
							className="block text-xs font-semibold text-gray-700 mb-1.5"
						>
							Status
						</label>
						<select
							id="edit-ticket-status"
							value={status}
							onChange={(e) => setStatus(e.target.value)}
							className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
						>
							{TICKET_STATUSES.map((s) => (
								<option key={s} value={s}>
									{s}
								</option>
							))}
						</select>
					</div>

					<div>
						<div className="flex items-center justify-between mb-1.5">
							<label
								htmlFor="edit-ticket-dept"
								className="block text-xs font-semibold text-gray-700"
							>
								Department
							</label>
							{departments.length > 0 && (
								<button
									type="button"
									onClick={() => setUseCustomDept((prev) => !prev)}
									className="text-[11px] font-medium text-[#6D28D9] hover:underline"
								>
									{useCustomDept ? "Choose from list" : "Enter ID manually"}
								</button>
							)}
						</div>

						{!useCustomDept && departments.length > 0 ? (
							<select
								id="edit-ticket-dept"
								value={deptId}
								onChange={(e) => setDeptId(e.target.value)}
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							>
								<option value="">Keep current department</option>
								{departments.map((dept) => (
									<option key={dept.id} value={dept.id}>
										{dept.name}
									</option>
								))}
							</select>
						) : (
							<input
								id="edit-ticket-dept"
								type="text"
								value={deptId}
								onChange={(e) => setDeptId(e.target.value)}
								placeholder="Department ID"
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							/>
						)}
					</div>

					<div>
						<label
							htmlFor="edit-ticket-description"
							className="block text-xs font-semibold text-gray-700 mb-1.5"
						>
							Description
						</label>
						<textarea
							id="edit-ticket-description"
							rows={4}
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 outline-none resize-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
						/>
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
							Save Changes
						</button>
					</div>
				</form>
			</div>
		</div>
	);
};
