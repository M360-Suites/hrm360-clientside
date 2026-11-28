import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	AlertCircle,
	ArrowLeft,
	Building2,
	CalendarClock,
	CheckCircle2,
	Clock3,
	ExternalLink,
	Inbox,
	LifeBuoy,
	Loader2,
	MessageSquare,
	Paperclip,
	PencilLine,
	Plus,
	RefreshCw,
	Search,
	Send,
	Sparkles,
	UserCheck,
	UserPlus,
} from "lucide-react";
import {
	useTicketStore,
	type AssignDeptEmployeesPayload,
	type AssignDeptLeadPayload,
	type CreateDepartmentPayload,
	type CreateTicketPayload,
	type TicketItem,
	type UpdateTicketPayload,
} from "../../store/useTicketStore";
import { useEmployeeStore } from "../../store/useEmployeeStore";
import { useAuthStore } from "../../store/useAuthStore";
import { CreateTicketModal } from "./components/CreateTicketModal";
import { UpdateTicketModal } from "./components/UpdateTicketModal";
import {
	AssignTicketModal,
	type AssignableEmployee,
} from "./components/AssignTicketModal";
import { DepartmentsModal } from "./components/DepartmentsModal";
import {
	TICKET_PRIORITIES,
	TICKET_STATUSES,
	formatFullDateTime,
	formatRelativeTime,
	getInitials,
	getPriorityBadgeClass,
	getPriorityDotClass,
	getStatusBadgeClass,
	isImageUrl,
} from "./utils";

type ToastState = {
	type: "success" | "error";
	message: string;
} | null;

const STATUS_FILTERS = ["All", ...TICKET_STATUSES] as const;

export default function Tickets() {
	const { user } = useAuthStore();
	const { employees, fetchEmployees } = useEmployeeStore();
	const {
		tickets,
		selectedTicket,
		departments,
		isLoading,
		isLoadingDetail,
		isSubmitting,
		isSendingChat,
		error,
		fetchTickets,
		fetchTicketById,
		fetchDepartments,
		createDepartment,
		assignEmployeesToDepartment,
		assignDepartmentLead,
		createTicket,
		updateTicket,
		assignTicket,
		sendTicketChat,
		setSelectedTicket,
		clearError,
	} = useTicketStore();

	const [searchQuery, setSearchQuery] = useState("");
	const [statusFilter, setStatusFilter] = useState<string>("All");
	const [priorityFilter, setPriorityFilter] = useState<string>("All");
	const [mobileShowDetail, setMobileShowDetail] = useState(false);

	const [showCreateModal, setShowCreateModal] = useState(false);
	const [showUpdateModal, setShowUpdateModal] = useState(false);
	const [showAssignModal, setShowAssignModal] = useState(false);
	const [showDepartmentsModal, setShowDepartmentsModal] = useState(false);

	const [chatInput, setChatInput] = useState("");
	const [toast, setToast] = useState<ToastState>(null);

	const chatEndRef = useRef<HTMLDivElement | null>(null);

	const currentUserId = String(user?._id || user?.id || user?.userId || "");
	const currentUserEmail = String(user?.email || "").toLowerCase();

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

	// Initial load: tickets, departments, and employees (for assignment)
	useEffect(() => {
		void fetchTickets().then((loaded) => {
			if (loaded.length > 0 && !useTicketStore.getState().selectedTicket) {
				void fetchTicketById(loaded[0]._id);
			}
		});
		void fetchDepartments();
		void fetchEmployees({ page: 1, limit: 1000 });
	}, [fetchTickets, fetchTicketById, fetchDepartments, fetchEmployees]);

	// Scroll chat to bottom when messages update
	useEffect(() => {
		chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
	}, [selectedTicket?._id, selectedTicket?.chats.length]);

	const stats = useMemo(() => {
		let open = 0;
		let inProgress = 0;
		let resolved = 0;
		for (const t of tickets) {
			const s = t.status.toLowerCase();
			if (s === "open") open += 1;
			else if (s === "in progress" || s === "in_progress" || s === "pending") {
				inProgress += 1;
			} else if (s === "resolved" || s === "closed") {
				resolved += 1;
			}
		}
		return {
			total: tickets.length,
			open,
			inProgress,
			resolved,
		};
	}, [tickets]);

	const filteredTickets = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		return tickets.filter((ticket) => {
			if (
				statusFilter !== "All" &&
				ticket.status.toLowerCase() !== statusFilter.toLowerCase()
			) {
				return false;
			}
			if (
				priorityFilter !== "All" &&
				ticket.priority.toLowerCase() !== priorityFilter.toLowerCase()
			) {
				return false;
			}
			if (q) {
				const haystack = [
					ticket.subject,
					ticket.description,
					ticket.ticketNumber,
					ticket.deptName,
					ticket.deptId,
					ticket.assignedTo?.name,
					ticket.createdBy?.name,
				]
					.filter(Boolean)
					.join(" ")
					.toLowerCase();
				return haystack.includes(q);
			}
			return true;
		});
	}, [tickets, statusFilter, priorityFilter, searchQuery]);

	const handleSelectTicket = (ticket: TicketItem) => {
		setSelectedTicket(ticket);
		setMobileShowDetail(true);
		setChatInput("");
		void fetchTicketById(ticket._id);
	};

	const handleRefresh = async () => {
		const refreshed = await fetchTickets();
		if (selectedTicket) {
			await fetchTicketById(selectedTicket._id);
		} else if (refreshed.length > 0) {
			await fetchTicketById(refreshed[0]._id);
		}
		showToast("success", "Tickets refreshed.");
	};

	const handleCreateTicket = async (payload: CreateTicketPayload) => {
		const created = await createTicket(payload);
		if (created) {
			setShowCreateModal(false);
			setMobileShowDetail(true);
			showToast("success", "Support ticket created.");
			void fetchTicketById(created._id);
		}
	};

	const handleUpdateTicket = async (payload: UpdateTicketPayload) => {
		const success = await updateTicket(payload);
		if (success) {
			setShowUpdateModal(false);
			showToast("success", "Ticket updated.");
		}
	};

	const handleQuickStatusChange = async (newStatus: string) => {
		if (!selectedTicket || selectedTicket.status === newStatus) return;
		const success = await updateTicket({
			ticketId: selectedTicket._id,
			status: newStatus,
		});
		if (success) {
			showToast("success", `Status changed to ${newStatus}.`);
		}
	};

	const handleAssignTicket = async (employeeId: string) => {
		if (!selectedTicket) return;
		const success = await assignTicket({
			ticketId: selectedTicket._id,
			employeeId,
		});
		if (success) {
			setShowAssignModal(false);
			showToast("success", "Ticket assigned successfully.");
		}
	};

	const handleCreateDepartment = async (payload: CreateDepartmentPayload) => {
		const created = await createDepartment(payload);
		if (created) {
			showToast("success", `Department "${created.name}" created.`);
		}
	};

	const handleAssignDeptEmployees = async (
		payload: AssignDeptEmployeesPayload,
	) => {
		const success = await assignEmployeesToDepartment(payload);
		if (success) {
			showToast("success", "Employees assigned to department.");
		}
	};

	const handleAssignDeptLead = async (payload: AssignDeptLeadPayload) => {
		const success = await assignDepartmentLead(payload);
		if (success) {
			showToast("success", "Department lead updated.");
		}
	};

	const handleSendChat = async (e?: React.FormEvent) => {
		e?.preventDefault();
		if (!selectedTicket || !chatInput.trim() || isSendingChat) return;
		const text = chatInput.trim();
		setChatInput("");
		const success = await sendTicketChat({
			ticketId: selectedTicket._id,
			message: text,
		});
		if (!success) {
			setChatInput(text);
		}
	};

	const resolveDepartmentLabel = (ticket: TicketItem) => {
		if (ticket.deptName) return ticket.deptName;
		const matched = departments.find((d) => d.id === ticket.deptId);
		if (matched) return matched.name;
		return ticket.deptId ? `Dept ${ticket.deptId.slice(-6)}` : "General";
	};

	const isOwnMessage = (senderId?: string, senderEmail?: string) => {
		if (currentUserId && senderId && senderId === currentUserId) return true;
		if (
			currentUserEmail &&
			senderEmail &&
			senderEmail.toLowerCase() === currentUserEmail
		) {
			return true;
		}
		return false;
	};

	return (
		<div className="mx-auto max-w-[1440px] flex flex-col gap-5 pb-6">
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
					<h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
						Support Tickets
					</h1>
					<p className="mt-1 text-sm text-gray-500">
						Track, assign, and resolve internal requests across departments
					</p>
				</div>

				<div className="flex items-center gap-2.5">
					<button
						type="button"
						onClick={() => void handleRefresh()}
						disabled={isLoading}
						aria-label="Refresh tickets"
						className="h-10 w-10 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 flex items-center justify-center transition-colors disabled:opacity-50"
					>
						<RefreshCw size={16} className={isLoading ? "animate-spin" : ""} />
					</button>
					<button
						type="button"
						onClick={() => setShowDepartmentsModal(true)}
						className="h-10 px-3.5 rounded-xl border border-gray-200 bg-white hover:bg-[#F3EEFF] hover:border-[#DDD1FF] hover:text-[#4A1D96] text-gray-700 text-sm font-medium inline-flex items-center gap-2 transition-colors"
					>
						<Building2 size={15} />
						<span className="hidden sm:inline">Departments</span>
					</button>
					<button
						type="button"
						onClick={() => setShowCreateModal(true)}
						className="h-10 px-4 sm:px-5 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm shadow-[#4A1D96]/20 transition-colors"
					>
						<Plus size={16} />
						New Ticket
					</button>
				</div>
			</div>

			{/* KPI Summary Strip */}
			<div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
				<button
					type="button"
					onClick={() => setStatusFilter("All")}
					className={`rounded-2xl border bg-white p-4 text-left transition-all hover:shadow-sm ${
						statusFilter === "All"
							? "border-[#8B5CF6]/60 ring-2 ring-[#8B5CF6]/10"
							: "border-gray-100"
					}`}
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-semibold text-gray-500">
							Total Tickets
						</span>
						<span className="w-8 h-8 rounded-xl bg-[#F3EEFF] text-[#4A1D96] flex items-center justify-center">
							<LifeBuoy size={16} />
						</span>
					</div>
					<p className="mt-2.5 text-2xl font-bold text-gray-900 tabular-nums">
						{stats.total}
					</p>
				</button>

				<button
					type="button"
					onClick={() => setStatusFilter("Open")}
					className={`rounded-2xl border bg-white p-4 text-left transition-all hover:shadow-sm ${
						statusFilter === "Open"
							? "border-indigo-300 ring-2 ring-indigo-500/10"
							: "border-gray-100"
					}`}
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-semibold text-gray-500">Open</span>
						<span className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
							<Inbox size={16} />
						</span>
					</div>
					<p className="mt-2.5 text-2xl font-bold text-gray-900 tabular-nums">
						{stats.open}
					</p>
				</button>

				<button
					type="button"
					onClick={() => setStatusFilter("In Progress")}
					className={`rounded-2xl border bg-white p-4 text-left transition-all hover:shadow-sm ${
						statusFilter === "In Progress"
							? "border-amber-300 ring-2 ring-amber-500/10"
							: "border-gray-100"
					}`}
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-semibold text-gray-500">
							In Progress
						</span>
						<span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
							<Clock3 size={16} />
						</span>
					</div>
					<p className="mt-2.5 text-2xl font-bold text-gray-900 tabular-nums">
						{stats.inProgress}
					</p>
				</button>

				<button
					type="button"
					onClick={() => setStatusFilter("Resolved")}
					className={`rounded-2xl border bg-white p-4 text-left transition-all hover:shadow-sm ${
						statusFilter === "Resolved"
							? "border-emerald-300 ring-2 ring-emerald-500/10"
							: "border-gray-100"
					}`}
				>
					<div className="flex items-center justify-between">
						<span className="text-xs font-semibold text-gray-500">
							Resolved
						</span>
						<span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
							<CheckCircle2 size={16} />
						</span>
					</div>
					<p className="mt-2.5 text-2xl font-bold text-gray-900 tabular-nums">
						{stats.resolved}
					</p>
				</button>
			</div>

			{/* Split-Pane Helpdesk Workspace */}
			<div className="rounded-2xl border border-gray-100 bg-white shadow-[0_1px_4px_rgba(15,23,42,0.03)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[580px] lg:h-[calc(100dvh-18.5rem)]">
				{/* Left Pane: Ticket Queue */}
				<div
					className={`lg:col-span-5 xl:col-span-4 border-b lg:border-b-0 lg:border-r border-gray-100 flex flex-col min-h-0 ${
						mobileShowDetail ? "hidden lg:flex" : "flex"
					}`}
				>
					{/* Search + Filters */}
					<div className="p-3.5 border-b border-gray-100 space-y-3 bg-[#FAFAFC]">
						<div className="flex items-center gap-2">
							<div className="flex-1 flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 h-10 focus-within:border-[#6D28D9] focus-within:ring-2 focus-within:ring-[#6D28D9]/10">
								<Search size={15} className="text-gray-400 shrink-0" />
								<input
									type="text"
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									placeholder="Search tickets..."
									className="w-full bg-transparent text-sm text-gray-800 placeholder:text-gray-400 outline-none"
								/>
							</div>
							<select
								value={priorityFilter}
								onChange={(e) => setPriorityFilter(e.target.value)}
								aria-label="Filter by priority"
								className="h-10 rounded-xl border border-gray-200 bg-white px-2.5 text-xs font-medium text-gray-700 outline-none focus:border-[#6D28D9]"
							>
								<option value="All">All Priority</option>
								{TICKET_PRIORITIES.map((p) => (
									<option key={p} value={p}>
										{p}
									</option>
								))}
							</select>
						</div>

						<div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
							{STATUS_FILTERS.map((status) => {
								const active = statusFilter === status;
								return (
									<button
										key={status}
										type="button"
										onClick={() => setStatusFilter(status)}
										className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
											active
												? "bg-[#4A1D96] text-white"
												: "bg-white text-gray-600 border border-gray-200/80 hover:bg-gray-50"
										}`}
									>
										{status}
									</button>
								);
							})}
						</div>
					</div>

					{/* Ticket List */}
					<div className="flex-1 overflow-y-auto divide-y divide-gray-100">
						{isLoading && tickets.length === 0 ? (
							<div className="flex flex-col items-center justify-center py-20">
								<Loader2 size={26} className="animate-spin text-[#4A1D96]" />
								<p className="mt-2.5 text-xs text-gray-400">
									Loading tickets...
								</p>
							</div>
						) : filteredTickets.length === 0 ? (
							<div className="flex flex-col items-center justify-center py-16 px-6 text-center">
								<div className="w-12 h-12 rounded-2xl bg-[#F3EEFF] text-[#6D28D9] flex items-center justify-center mb-3">
									<Inbox size={22} />
								</div>
								<p className="text-sm font-semibold text-gray-800">
									{tickets.length === 0
										? "No support tickets yet"
										: "No matching tickets"}
								</p>
								<p className="mt-1 text-xs text-gray-500 max-w-[220px]">
									{tickets.length === 0
										? "Create a ticket to get help from HR, IT, or Finance."
										: "Try adjusting your search or status filter."}
								</p>
								{tickets.length === 0 && (
									<button
										type="button"
										onClick={() => setShowCreateModal(true)}
										className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F3EEFF] hover:bg-[#E9DFFF] px-4 py-2 text-xs font-semibold text-[#4A1D96] transition-colors"
									>
										<Plus size={14} />
										Create Ticket
									</button>
								)}
							</div>
						) : (
							filteredTickets.map((ticket) => {
								const isSelected = selectedTicket?._id === ticket._id;
								return (
									<button
										key={ticket._id}
										type="button"
										onClick={() => handleSelectTicket(ticket)}
										className={`w-full text-left p-4 transition-colors relative ${
											isSelected
												? "bg-[#F6F2FF]"
												: "bg-white hover:bg-gray-50/80"
										}`}
									>
										{isSelected && (
											<span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#4A1D96]" />
										)}

										<div className="flex items-center justify-between gap-2 mb-1.5">
											<div className="flex items-center gap-1.5 min-w-0">
												<span className="text-[11px] font-mono font-semibold text-gray-400">
													{ticket.ticketNumber}
												</span>
												<span
													className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getPriorityBadgeClass(ticket.priority)}`}
												>
													<span
														className={`w-1.5 h-1.5 rounded-full ${getPriorityDotClass(ticket.priority)}`}
													/>
													{ticket.priority}
												</span>
											</div>
											<span
												className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClass(ticket.status)}`}
											>
												{ticket.status}
											</span>
										</div>

										<h3 className="text-sm font-semibold text-gray-900 line-clamp-1">
											{ticket.subject}
										</h3>

										{ticket.description && (
											<p className="mt-1 text-xs text-gray-500 line-clamp-2 leading-relaxed">
												{ticket.description}
											</p>
										)}

										<div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-gray-400">
											<div className="flex items-center gap-2 min-w-0">
												<span className="inline-flex items-center gap-1 rounded-md bg-gray-100/90 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 truncate max-w-[110px]">
													<Building2 size={10} />
													{resolveDepartmentLabel(ticket)}
												</span>
												{ticket.assignedTo ? (
													<span className="inline-flex items-center gap-1 text-gray-500 truncate max-w-[100px]">
														<UserCheck size={11} className="text-[#6D28D9]" />
														{ticket.assignedTo.name}
													</span>
												) : (
													<span className="text-gray-400">Unassigned</span>
												)}
											</div>

											<div className="flex items-center gap-2.5 shrink-0">
												{ticket.chatCount > 0 && (
													<span className="inline-flex items-center gap-1 text-gray-500">
														<MessageSquare size={11} />
														{ticket.chatCount}
													</span>
												)}
												<span>{formatRelativeTime(ticket.createdAt)}</span>
											</div>
										</div>
									</button>
								);
							})
						)}
					</div>
				</div>

				{/* Right Pane: Ticket Detail & Live Chat */}
				<div
					className={`lg:col-span-7 xl:col-span-8 flex flex-col min-h-0 bg-[#FCFCFD] ${
						mobileShowDetail ? "flex" : "hidden lg:flex"
					}`}
				>
					{!selectedTicket ? (
						<div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
							<div className="w-16 h-16 rounded-2xl bg-[#F3EEFF] text-[#4A1D96] flex items-center justify-center mb-4">
								<Sparkles size={28} />
							</div>
							<h3 className="text-base font-semibold text-gray-900">
								Select a ticket to inspect
							</h3>
							<p className="mt-1.5 text-sm text-gray-500 max-w-sm">
								Choose a ticket from the queue on the left to view full details,
								update its status, assign a team member, or reply in the
								discussion thread.
							</p>
							<button
								type="button"
								onClick={() => setShowCreateModal(true)}
								className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] px-5 py-2.5 text-sm font-semibold text-white transition-colors"
							>
								<Plus size={16} />
								Open a New Ticket
							</button>
						</div>
					) : (
						<>
							{/* Detail Header */}
							<div className="p-4 sm:p-5 bg-white border-b border-gray-100">
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div className="min-w-0 flex-1">
										<button
											type="button"
											onClick={() => setMobileShowDetail(false)}
											className="lg:hidden mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A1D96]"
										>
											<ArrowLeft size={14} />
											Back to tickets
										</button>

										<div className="flex flex-wrap items-center gap-2">
											<span className="text-xs font-mono font-semibold text-gray-400">
												{selectedTicket.ticketNumber}
											</span>
											<span
												className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getPriorityBadgeClass(selectedTicket.priority)}`}
											>
												<span
													className={`w-1.5 h-1.5 rounded-full ${getPriorityDotClass(selectedTicket.priority)}`}
												/>
												{selectedTicket.priority} Priority
											</span>
										</div>

										<h2 className="mt-1.5 text-lg sm:text-xl font-bold text-gray-900 leading-snug">
											{selectedTicket.subject}
										</h2>
									</div>

									{/* Quick Actions */}
									<div className="flex flex-wrap items-center gap-2">
										<select
											value={selectedTicket.status}
											disabled={isSubmitting}
											onChange={(e) =>
												void handleQuickStatusChange(e.target.value)
											}
											aria-label="Update ticket status"
											className={`h-9 rounded-xl border px-3 text-xs font-semibold outline-none cursor-pointer transition-colors ${getStatusBadgeClass(selectedTicket.status)}`}
										>
											{TICKET_STATUSES.map((s) => (
												<option key={s} value={s}>
													{s}
												</option>
											))}
										</select>

										<button
											type="button"
											onClick={() => setShowAssignModal(true)}
											className="h-9 px-3 rounded-xl border border-gray-200 bg-white hover:bg-[#F3EEFF] hover:border-[#DDD1FF] hover:text-[#4A1D96] text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5 transition-colors"
										>
											<UserPlus size={14} />
											Assign
										</button>

										<button
											type="button"
											onClick={() => setShowUpdateModal(true)}
											className="h-9 px-3 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 inline-flex items-center gap-1.5 transition-colors"
										>
											<PencilLine size={14} />
											Edit
										</button>
									</div>
								</div>

								{/* Metadata Pills */}
								<div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-500">
									<span className="inline-flex items-center gap-1.5">
										<Building2 size={14} className="text-gray-400" />
										<strong className="font-semibold text-gray-700">
											{resolveDepartmentLabel(selectedTicket)}
										</strong>
									</span>

									<span className="inline-flex items-center gap-1.5">
										<UserCheck size={14} className="text-gray-400" />
										<span>Assignee:</span>
										{selectedTicket.assignedTo ? (
											<strong className="font-semibold text-gray-800">
												{selectedTicket.assignedTo.name}
											</strong>
										) : (
											<button
												type="button"
												onClick={() => setShowAssignModal(true)}
												className="font-semibold text-[#6D28D9] hover:underline"
											>
												Assign someone
											</button>
										)}
									</span>

									<span className="inline-flex items-center gap-1.5">
										<CalendarClock size={14} className="text-gray-400" />
										<span>{formatFullDateTime(selectedTicket.createdAt)}</span>
									</span>
								</div>
							</div>

							{/* Scrollable Ticket Body + Chat History */}
							<div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
								{/* Description Card */}
								<div className="rounded-2xl border border-gray-100 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
									<div className="flex items-center justify-between gap-2 mb-2.5">
										<span className="text-xs font-semibold uppercase tracking-wider text-gray-400">
											Description
										</span>
										{selectedTicket.createdBy && (
											<span className="text-xs text-gray-500">
												Opened by{" "}
												<strong className="font-medium text-gray-700">
													{selectedTicket.createdBy.name}
												</strong>
											</span>
										)}
									</div>

									<p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">
										{selectedTicket.description || "No description provided."}
									</p>

									{selectedTicket.media && (
										<div className="mt-4 pt-3.5 border-t border-gray-100">
											{isImageUrl(selectedTicket.media) ? (
												<a
													href={selectedTicket.media}
													target="_blank"
													rel="noopener noreferrer"
													className="inline-block group"
												>
													<img
														src={selectedTicket.media}
														alt="Ticket attachment"
														className="max-h-48 rounded-xl border border-gray-200 object-cover group-hover:opacity-90 transition-opacity"
													/>
												</a>
											) : (
												<a
													href={selectedTicket.media}
													target="_blank"
													rel="noopener noreferrer"
													className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-[#F3EEFF] hover:border-[#DDD1FF] px-3 py-2 text-xs font-medium text-[#4A1D96] transition-colors max-w-full"
												>
													<Paperclip size={13} className="shrink-0" />
													<span className="truncate">{selectedTicket.media}</span>
													<ExternalLink size={12} className="shrink-0" />
												</a>
											)}
										</div>
									)}
								</div>

								{/* Discussion Thread */}
								<div>
									<div className="flex items-center justify-between mb-3">
										<h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1.5">
											<MessageSquare size={13} />
											Discussion ({selectedTicket.chats.length})
										</h3>
										{isLoadingDetail && (
											<span className="inline-flex items-center gap-1.5 text-xs text-gray-400">
												<Loader2 size={12} className="animate-spin" />
												Syncing...
											</span>
										)}
									</div>

									{selectedTicket.chats.length === 0 ? (
										<div className="rounded-2xl border border-dashed border-gray-200 bg-white/70 py-10 px-4 text-center">
											<MessageSquare
												size={22}
												className="mx-auto text-gray-300 mb-2"
											/>
											<p className="text-sm font-medium text-gray-600">
												No messages yet
											</p>
											<p className="mt-0.5 text-xs text-gray-400">
												Post an update or question below to start the ticket
												discussion.
											</p>
										</div>
									) : (
										<div className="space-y-3.5">
											{selectedTicket.chats.map((chat) => {
												const mine = isOwnMessage(
													chat.senderId,
													chat.senderEmail,
												);
												return (
													<div
														key={chat._id}
														className={`flex items-end gap-2.5 ${
															mine ? "flex-row-reverse" : "flex-row"
														}`}
													>
														<div
															className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
																mine
																	? "bg-[#4A1D96] text-white"
																	: "bg-indigo-100 text-[#4A1D96]"
															}`}
														>
															{getInitials(chat.senderName)}
														</div>

														<div
															className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
																mine
																	? "bg-[#4A1D96] text-white rounded-br-sm"
																	: "bg-white border border-gray-100 text-gray-800 rounded-bl-sm"
															}`}
														>
															<div
																className={`flex items-center gap-2 mb-1 text-[11px] ${
																	mine ? "text-indigo-200" : "text-gray-400"
																}`}
															>
																<span className="font-semibold">
																	{mine ? "You" : chat.senderName}
																</span>
																<span>·</span>
																<span>{formatRelativeTime(chat.createdAt)}</span>
															</div>
															<p className="whitespace-pre-wrap break-words">
																{chat.message}
															</p>
														</div>
													</div>
												);
											})}
											<div ref={chatEndRef} />
										</div>
									)}
								</div>
							</div>

							{/* Sticky Reply Composer */}
							<form
								onSubmit={handleSendChat}
								className="p-3.5 sm:p-4 bg-white border-t border-gray-100"
							>
								<div className="flex items-end gap-2.5 rounded-2xl border border-gray-200 bg-[#FAFAFC] p-2 focus-within:bg-white focus-within:border-[#6D28D9] focus-within:ring-2 focus-within:ring-[#6D28D9]/10 transition-all">
									<textarea
										rows={1}
										value={chatInput}
										onChange={(e) => setChatInput(e.target.value)}
										onKeyDown={(e) => {
											if (e.key === "Enter" && !e.shiftKey) {
												e.preventDefault();
												void handleSendChat();
											}
										}}
										placeholder="Write a reply to this ticket... (Enter to send)"
										className="flex-1 max-h-28 min-h-[38px] bg-transparent px-2.5 py-2 text-sm text-gray-800 placeholder:text-gray-400 outline-none resize-none"
									/>
									<button
										type="submit"
										disabled={!chatInput.trim() || isSendingChat}
										className="h-10 px-4 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 disabled:opacity-50"
									>
										{isSendingChat ? (
											<Loader2 size={15} className="animate-spin" />
										) : (
											<Send size={15} />
										)}
										Send
									</button>
								</div>
							</form>
						</>
					)}
				</div>
			</div>

			{/* Modals */}
			{showCreateModal && (
				<CreateTicketModal
					departments={departments}
					isSubmitting={isSubmitting}
					onClose={() => setShowCreateModal(false)}
					onSubmit={handleCreateTicket}
				/>
			)}

			{showUpdateModal && selectedTicket && (
				<UpdateTicketModal
					key={selectedTicket._id}
					ticket={selectedTicket}
					departments={departments}
					isSubmitting={isSubmitting}
					onClose={() => setShowUpdateModal(false)}
					onSubmit={handleUpdateTicket}
				/>
			)}

			{showAssignModal && selectedTicket && (
				<AssignTicketModal
					key={selectedTicket._id}
					ticket={selectedTicket}
					employees={employees as AssignableEmployee[]}
					isSubmitting={isSubmitting}
					onClose={() => setShowAssignModal(false)}
					onAssign={handleAssignTicket}
				/>
			)}

			{showDepartmentsModal && (
				<DepartmentsModal
					departments={departments}
					employees={employees as AssignableEmployee[]}
					isSubmitting={isSubmitting}
					onClose={() => setShowDepartmentsModal(false)}
					onCreateDepartment={handleCreateDepartment}
					onAssignEmployees={handleAssignDeptEmployees}
					onAssignLead={handleAssignDeptLead}
				/>
			)}
		</div>
	);
}
