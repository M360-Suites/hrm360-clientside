import { create } from "zustand";
import api from "../api/axios";
import { getCookie } from "../utils/cookies";

type UnknownRecord = Record<string, unknown>;

export type TicketPriority = "Low" | "Medium" | "High" | "Urgent";
export type TicketStatus = "Open" | "In Progress" | "Resolved" | "Closed";

export interface TicketPerson {
	id: string;
	name: string;
	email?: string;
	role?: string;
}

export interface TicketDepartment {
	id: string;
	_id: string;
	name: string;
	lead?: TicketPerson | null;
	employees?: TicketPerson[];
}

export interface CreateDepartmentPayload {
	name: string;
	lead?: string;
}

export interface AssignDeptEmployeesPayload {
	deptId: string;
	employeeIds: string[];
}

export interface AssignDeptLeadPayload {
	deptId: string;
	employeeId: string;
}

export interface TicketChatMessage {
	_id: string;
	id: string;
	message: string;
	senderId?: string;
	senderName: string;
	senderEmail?: string;
	senderRole?: string;
	createdAt?: string;
}

export interface TicketItem {
	_id: string;
	id: string;
	ticketNumber?: string;
	subject: string;
	description: string;
	priority: string;
	status: string;
	deptId: string;
	deptName?: string;
	media?: string;
	assignedTo?: TicketPerson | null;
	createdBy?: TicketPerson | null;
	chats: TicketChatMessage[];
	chatCount: number;
	createdAt?: string;
	updatedAt?: string;
}

export interface CreateTicketPayload {
	subject: string;
	deptId: string;
	priority: string;
	description: string;
	media?: string;
}

export interface UpdateTicketPayload {
	ticketId: string;
	description?: string;
	status?: string;
	deptId?: string;
}

export interface AssignTicketPayload {
	ticketId: string;
	employeeId: string;
}

export interface SendTicketChatPayload {
	ticketId: string;
	message: string;
}

interface TicketState {
	tickets: TicketItem[];
	selectedTicket: TicketItem | null;
	departments: TicketDepartment[];
	isLoading: boolean;
	isLoadingDetail: boolean;
	isSubmitting: boolean;
	isSendingChat: boolean;
	error: string | null;

	fetchTickets: () => Promise<TicketItem[]>;
	fetchTicketById: (ticketId: string) => Promise<TicketItem | null>;
	fetchDepartments: () => Promise<TicketDepartment[]>;
	createDepartment: (
		payload: CreateDepartmentPayload,
	) => Promise<TicketDepartment | null>;
	assignEmployeesToDepartment: (
		payload: AssignDeptEmployeesPayload,
	) => Promise<boolean>;
	assignDepartmentLead: (payload: AssignDeptLeadPayload) => Promise<boolean>;
	createTicket: (payload: CreateTicketPayload) => Promise<TicketItem | null>;
	updateTicket: (payload: UpdateTicketPayload) => Promise<boolean>;
	assignTicket: (payload: AssignTicketPayload) => Promise<boolean>;
	sendTicketChat: (payload: SendTicketChatPayload) => Promise<boolean>;
	setSelectedTicket: (ticket: TicketItem | null) => void;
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

const extractArray = (responseData: unknown, preferredKeys: string[]): unknown[] => {
	if (Array.isArray(responseData)) return responseData;
	const root = isRecord(responseData) ? responseData : {};
	const data = root.data ?? responseData;

	if (Array.isArray(data)) return data;

	if (isRecord(data)) {
		for (const key of preferredKeys) {
			if (Array.isArray(data[key])) return data[key] as unknown[];
		}
		const firstNested = Object.values(data).find((val) => Array.isArray(val));
		if (Array.isArray(firstNested)) return firstNested;
	}

	for (const key of preferredKeys) {
		if (Array.isArray(root[key])) return root[key] as unknown[];
	}

	const firstRoot = Object.values(root).find((val) => Array.isArray(val));
	if (Array.isArray(firstRoot)) return firstRoot;

	return [];
};

const normalizePerson = (raw: unknown): TicketPerson | null => {
	if (!raw) return null;
	if (typeof raw === "string") {
		const trimmed = raw.trim();
		if (!trimmed) return null;
		return { id: trimmed, name: trimmed };
	}
	if (!isRecord(raw)) return null;

	const id = String(raw._id || raw.id || raw.employeeId || raw.userId || "").trim();
	const name = String(
		raw.name ||
			raw.fullName ||
			(raw.firstName
				? `${String(raw.firstName)} ${String(raw.lastName || "")}`.trim()
				: "") ||
			raw.email ||
			id ||
			"Team Member",
	);

	if (!id && !name) return null;
	return {
		id: id || name,
		name,
		email: typeof raw.email === "string" ? raw.email : undefined,
		role: typeof raw.role === "string" ? raw.role : undefined,
	};
};

const normalizeChatMessage = (raw: unknown, index: number): TicketChatMessage | null => {
	if (!isRecord(raw)) return null;
	const message = String(raw.message || raw.text || raw.content || raw.body || "").trim();
	if (!message) return null;

	const senderObj = raw.sender || raw.user || raw.author || raw.employee || raw.createdBy;
	const sender = normalizePerson(senderObj);

	const id = String(
		raw._id || raw.id || `${raw.createdAt || "msg"}-${index}`,
	);

	return {
		_id: id,
		id,
		message,
		senderId:
			(typeof raw.senderId === "string" && raw.senderId) ||
			(typeof raw.userId === "string" && raw.userId) ||
			sender?.id,
		senderName:
			(typeof raw.senderName === "string" && raw.senderName) ||
			sender?.name ||
			"Team Member",
		senderEmail: sender?.email,
		senderRole: sender?.role,
		createdAt:
			typeof raw.createdAt === "string"
				? raw.createdAt
				: typeof raw.created_at === "string"
					? raw.created_at
					: typeof raw.timestamp === "string"
						? raw.timestamp
						: typeof raw.sentAt === "string"
							? raw.sentAt
							: undefined,
	};
};

const normalizeChats = (rawChats: unknown): TicketChatMessage[] => {
	if (!Array.isArray(rawChats)) return [];
	return rawChats
		.map((item, idx) => normalizeChatMessage(item, idx))
		.filter((item): item is TicketChatMessage => Boolean(item));
};

const normalizeTicket = (raw: unknown, externalChats?: unknown): TicketItem | null => {
	if (!isRecord(raw)) return null;
	const source =
		!raw._id && !raw.id && !raw.ticketId && isRecord(raw.ticket)
			? raw.ticket
			: raw;

	const id = String(source._id || source.id || source.ticketId || "").trim();
	if (!id) return null;

	const deptField = source.dept || source.department || source.deptId;
	let deptId = "";
	let deptName: string | undefined;

	if (isRecord(deptField)) {
		deptId = String(deptField._id || deptField.id || "").trim();
		deptName =
			typeof deptField.name === "string"
				? deptField.name
				: typeof deptField.title === "string"
					? deptField.title
					: undefined;
	} else if (typeof deptField === "string") {
		deptId = deptField.trim();
	}

	if (!deptId && typeof source.deptId === "string") {
		deptId = source.deptId.trim();
	}
	if (!deptName && typeof source.deptName === "string") {
		deptName = source.deptName.trim();
	}

	const chatsRaw =
		externalChats ??
		raw.chats ??
		raw.messages ??
		raw.comments ??
		source.chats ??
		source.messages ??
		source.comments ??
		source.discussion;
	const chats = normalizeChats(chatsRaw);

	const rawChatCount =
		source.chatCount ?? source.messagesCount ?? source.commentsCount ?? chats.length;

	return {
		_id: id,
		id,
		ticketNumber:
			typeof source.ticketNumber === "string"
				? source.ticketNumber
				: typeof source.code === "string"
					? source.code
					: typeof source.reference === "string"
						? source.reference
						: `#${id.slice(-6).toUpperCase()}`,
		subject: String(source.subject || source.title || "Untitled Ticket"),
		description: String(source.description || source.details || ""),
		priority: String(source.priority || "Low"),
		status: String(source.status || "Open"),
		deptId,
		deptName,
		media:
			typeof source.media === "string" && source.media.trim()
				? source.media.trim()
				: typeof source.attachment === "string" && source.attachment.trim()
					? source.attachment.trim()
					: undefined,
		assignedTo: normalizePerson(
			source.assignedTo || source.assignee || source.employee || source.assignedEmployee,
		),
		createdBy: normalizePerson(
			source.createdBy || source.reporter || source.openedBy || source.user,
		),
		chats,
		chatCount: Number.isFinite(Number(rawChatCount))
			? Number(rawChatCount)
			: chats.length,
		createdAt:
			typeof source.createdAt === "string"
				? source.createdAt
				: typeof source.created_at === "string"
					? source.created_at
					: undefined,
		updatedAt:
			typeof source.updatedAt === "string"
				? source.updatedAt
				: typeof source.updated_at === "string"
					? source.updated_at
					: undefined,
	};
};

const normalizeDepartment = (raw: unknown): TicketDepartment | null => {
	if (!isRecord(raw)) return null;
	const source =
		!raw._id && !raw.id && !raw.deptId && isRecord(raw.dept)
			? raw.dept
			: !raw._id && !raw.id && !raw.deptId && isRecord(raw.department)
				? raw.department
				: raw;
	const id = String(source._id || source.id || source.deptId || "").trim();
	const name = String(
		source.name || source.title || source.departmentName || "",
	).trim();
	if (!id || !name) return null;

	const rawEmployees = Array.isArray(source.employees)
		? source.employees
		: Array.isArray(source.members)
			? source.members
			: [];
	const employees = rawEmployees
		.map(normalizePerson)
		.filter((p): p is TicketPerson => Boolean(p));

	return {
		id,
		_id: id,
		name,
		lead: normalizePerson(source.lead || source.head || source.manager),
		employees,
	};
};

const mergeDiscoveredDepartments = (
	existing: TicketDepartment[],
	tickets: TicketItem[],
): TicketDepartment[] => {
	const map = new Map<string, TicketDepartment>();
	existing.forEach((dept) => map.set(dept.id, dept));
	tickets.forEach((ticket) => {
		if (ticket.deptId && ticket.deptName && !map.has(ticket.deptId)) {
			map.set(ticket.deptId, {
				id: ticket.deptId,
				_id: ticket.deptId,
				name: ticket.deptName,
			});
		}
	});
	return Array.from(map.values());
};

const isEmptyCollection404 = (error: unknown): boolean => {
	const err = error as {
		response?: { status?: number; data?: { message?: string } };
	};
	if (err?.response?.status !== 404) return false;
	const msg = String(err?.response?.data?.message || "").toLowerCase();
	if (!msg) return false;
	if (msg.includes("route") || msg.includes("cannot get") || msg.includes("endpoint")) {
		return false;
	}
	return msg.includes("no ") || msg.includes("not found") || msg.includes("empty");
};

export const useTicketStore = create<TicketState>((set, get) => ({
	tickets: [],
	selectedTicket: null,
	departments: [],
	isLoading: false,
	isLoadingDetail: false,
	isSubmitting: false,
	isSendingChat: false,
	error: null,

	setSelectedTicket: (ticket) => set({ selectedTicket: ticket }),

	clearError: () => set({ error: null }),

	fetchTickets: async () => {
		set({ isLoading: true, error: null });
		try {
			const response = await api.get("/ticket", getOrgConfig());
			const rawList = extractArray(response.data, [
				"tickets",
				"docs",
				"data",
				"items",
				"results",
			]);
			const tickets = rawList
				.map((item) => normalizeTicket(item))
				.filter((item): item is TicketItem => Boolean(item));

			const currentSelected = get().selectedTicket;
			const updatedSelected = currentSelected
				? tickets.find((t) => t._id === currentSelected._id)
				: null;

			set((state) => ({
				tickets,
				departments: mergeDiscoveredDepartments(state.departments, tickets),
				selectedTicket: updatedSelected
					? {
							...updatedSelected,
							chats:
								updatedSelected.chats.length > 0
									? updatedSelected.chats
									: currentSelected?.chats || [],
						}
					: state.selectedTicket,
				isLoading: false,
				error: null,
			}));

			return tickets;
		} catch (error: unknown) {
			if (isEmptyCollection404(error)) {
				set({ tickets: [], isLoading: false, error: null });
				return [];
			}
			set({
				error: getErrorMessage(error, "Failed to fetch tickets"),
				isLoading: false,
			});
			return [];
		}
	},

	fetchTicketById: async (ticketId: string) => {
		if (!ticketId) return null;
		set({ isLoadingDetail: true, error: null });
		try {
			const response = await api.get(`/ticket/${ticketId}`, getOrgConfig());
			const root = isRecord(response.data) ? response.data : {};
			const data = isRecord(root.data) ? root.data : root;

			const externalChats =
				data.chats ??
				data.messages ??
				data.chat ??
				data.discussion ??
				root.chats ??
				root.messages;

			const ticketSource = data.ticket ?? data;
			const normalized = normalizeTicket(ticketSource, externalChats);

			if (normalized) {
				set((state) => ({
					selectedTicket: normalized,
					tickets: state.tickets.some((t) => t._id === normalized._id)
						? state.tickets.map((t) =>
								t._id === normalized._id ? { ...t, ...normalized } : t,
							)
						: [normalized, ...state.tickets],
					departments: mergeDiscoveredDepartments(state.departments, [normalized]),
					isLoadingDetail: false,
					error: null,
				}));
				return normalized;
			}

			set({ isLoadingDetail: false });
			return null;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to fetch ticket details"),
				isLoadingDetail: false,
			});
			return null;
		}
	},

	fetchDepartments: async () => {
		try {
			const response = await api.get("/dept", getOrgConfig());
			const list = extractArray(response.data, [
				"departments",
				"depts",
				"docs",
				"data",
				"items",
			]);
			const departments = list
				.map(normalizeDepartment)
				.filter((d): d is TicketDepartment => Boolean(d));
			set((state) => ({
				departments: mergeDiscoveredDepartments(departments, state.tickets),
			}));
			return departments;
		} catch (error: unknown) {
			if (isEmptyCollection404(error)) {
				return get().departments;
			}
			return get().departments;
		}
	},

	createDepartment: async (payload) => {
		const name = payload.name.trim();
		if (!name) return null;

		set({ isSubmitting: true, error: null });
		try {
			const body: UnknownRecord = { name };
			if (payload.lead?.trim()) {
				body.lead = payload.lead.trim();
			}
			const response = await api.post("/dept", body, getOrgConfig());
			const root = isRecord(response.data) ? response.data : {};
			const data = isRecord(root.data) ? root.data : root;
			const created = normalizeDepartment(data.dept ?? data.department ?? data);

			if (created) {
				set((state) => ({
					departments: [
						created,
						...state.departments.filter((d) => d.id !== created.id),
					],
					isSubmitting: false,
					error: null,
				}));
				return created;
			}

			const refreshed = await get().fetchDepartments();
			set({ isSubmitting: false, error: null });
			return (
				refreshed.find((d) => d.name.toLowerCase() === name.toLowerCase()) ||
				refreshed[0] ||
				null
			);
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to create department"),
				isSubmitting: false,
			});
			return null;
		}
	},

	assignEmployeesToDepartment: async (payload) => {
		if (!payload.deptId || !payload.employeeIds.length) return false;
		set({ isSubmitting: true, error: null });
		try {
			await api.put(
				"/dept",
				{
					deptId: payload.deptId,
					employeeIds: payload.employeeIds,
				},
				getOrgConfig(),
			);
			await get().fetchDepartments();
			set({ isSubmitting: false, error: null });
			return true;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to assign employees to department"),
				isSubmitting: false,
			});
			return false;
		}
	},

	assignDepartmentLead: async (payload) => {
		if (!payload.deptId || !payload.employeeId) return false;
		set({ isSubmitting: true, error: null });
		try {
			await api.patch(
				"/dept",
				{
					deptId: payload.deptId,
					employeeId: payload.employeeId,
				},
				getOrgConfig(),
			);
			await get().fetchDepartments();
			set({ isSubmitting: false, error: null });
			return true;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to assign department lead"),
				isSubmitting: false,
			});
			return false;
		}
	},

	createTicket: async (payload) => {
		set({ isSubmitting: true, error: null });
		try {
			const cleanPayload: UnknownRecord = {
				subject: payload.subject.trim(),
				deptId: payload.deptId.trim(),
				priority: payload.priority,
				description: payload.description.trim(),
			};
			if (payload.media?.trim()) {
				cleanPayload.media = payload.media.trim();
			}

			const response = await api.post("/ticket", cleanPayload, getOrgConfig());
			const root = isRecord(response.data) ? response.data : {};
			const data = isRecord(root.data) ? root.data : root;
			const created = normalizeTicket(data.ticket ?? data);

			if (created) {
				set((state) => ({
					tickets: [created, ...state.tickets.filter((t) => t._id !== created._id)],
					selectedTicket: created,
					isSubmitting: false,
					error: null,
				}));
				return created;
			}

			const refreshed = await get().fetchTickets();
			set({
				selectedTicket: refreshed[0] || get().selectedTicket,
				isSubmitting: false,
				error: null,
			});
			return refreshed[0] || null;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to create ticket"),
				isSubmitting: false,
			});
			return null;
		}
	},

	updateTicket: async (payload) => {
		set({ isSubmitting: true, error: null });
		try {
			const cleanPayload: UnknownRecord = {
				ticketId: payload.ticketId,
			};
			if (payload.description !== undefined) {
				cleanPayload.description = payload.description.trim();
			}
			if (payload.status !== undefined) {
				cleanPayload.status = payload.status;
			}
			if (payload.deptId !== undefined && payload.deptId.trim()) {
				cleanPayload.deptId = payload.deptId.trim();
			}

			const response = await api.patch("/ticket", cleanPayload, getOrgConfig());
			const root = isRecord(response.data) ? response.data : {};
			const data = isRecord(root.data) ? root.data : root;
			const updated = normalizeTicket(data.ticket ?? data);

			set((state) => {
				const applyUpdate = (ticket: TicketItem): TicketItem => ({
					...ticket,
					...(updated || {}),
					description:
						payload.description !== undefined
							? payload.description.trim()
							: updated?.description ?? ticket.description,
					status: payload.status ?? updated?.status ?? ticket.status,
					deptId: payload.deptId?.trim() || updated?.deptId || ticket.deptId,
					chats:
						updated && updated.chats.length > 0 ? updated.chats : ticket.chats,
				});

				return {
					tickets: state.tickets.map((t) =>
						t._id === payload.ticketId ? applyUpdate(t) : t,
					),
					selectedTicket:
						state.selectedTicket?._id === payload.ticketId
							? applyUpdate(state.selectedTicket)
							: state.selectedTicket,
					isSubmitting: false,
					error: null,
				};
			});

			return true;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to update ticket"),
				isSubmitting: false,
			});
			return false;
		}
	},

	assignTicket: async (payload) => {
		set({ isSubmitting: true, error: null });
		try {
			await api.put(
				"/ticket/assign",
				{
					ticketId: payload.ticketId,
					employeeId: payload.employeeId,
				},
				getOrgConfig(),
			);

			await get().fetchTicketById(payload.ticketId);
			set({ isSubmitting: false, error: null });
			return true;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to assign ticket"),
				isSubmitting: false,
			});
			return false;
		}
	},

	sendTicketChat: async (payload) => {
		const trimmed = payload.message.trim();
		if (!payload.ticketId || !trimmed) return false;

		set({ isSendingChat: true, error: null });
		try {
			const response = await api.post(
				"/ticket/chat",
				{
					ticketId: payload.ticketId,
					message: trimmed,
				},
				getOrgConfig(),
			);

			const root = isRecord(response.data) ? response.data : {};
			const data = isRecord(root.data) ? root.data : root;
			const returnedChat = normalizeChatMessage(
				data.chat ?? data.message ?? data,
				Date.now(),
			);

			if (returnedChat) {
				set((state) => {
					const appendChat = (ticket: TicketItem): TicketItem => {
						const exists = ticket.chats.some((c) => c._id === returnedChat._id);
						const nextChats = exists
							? ticket.chats
							: [...ticket.chats, returnedChat];
						return {
							...ticket,
							chats: nextChats,
							chatCount: nextChats.length,
						};
					};
					return {
						tickets: state.tickets.map((t) =>
							t._id === payload.ticketId ? appendChat(t) : t,
						),
						selectedTicket:
							state.selectedTicket?._id === payload.ticketId
								? appendChat(state.selectedTicket)
								: state.selectedTicket,
					};
				});
			}

			// Sync canonical thread from backend
			await get().fetchTicketById(payload.ticketId);
			set({ isSendingChat: false, error: null });
			return true;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to send message"),
				isSendingChat: false,
			});
			return false;
		}
	},
}));
