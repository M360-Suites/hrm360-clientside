import type { TicketPriority, TicketStatus } from "../../store/useTicketStore";

export const TICKET_PRIORITIES: TicketPriority[] = [
	"Low",
	"Medium",
	"High",
	"Urgent",
];

export const TICKET_STATUSES: TicketStatus[] = [
	"Open",
	"In Progress",
	"Resolved",
	"Closed",
];

export const getPriorityBadgeClass = (priority?: string): string => {
	switch ((priority || "").toLowerCase()) {
		case "urgent":
		case "critical":
			return "bg-rose-50 text-rose-700 border-rose-200/80";
		case "high":
			return "bg-amber-50 text-amber-700 border-amber-200/80";
		case "medium":
			return "bg-blue-50 text-blue-700 border-blue-200/80";
		case "low":
		default:
			return "bg-slate-100 text-slate-600 border-slate-200/80";
	}
};

export const getPriorityDotClass = (priority?: string): string => {
	switch ((priority || "").toLowerCase()) {
		case "urgent":
		case "critical":
			return "bg-rose-500";
		case "high":
			return "bg-amber-500";
		case "medium":
			return "bg-blue-500";
		case "low":
		default:
			return "bg-slate-400";
	}
};

export const getStatusBadgeClass = (status?: string): string => {
	switch ((status || "").toLowerCase()) {
		case "open":
			return "bg-indigo-50 text-[#4A1D96] border-indigo-200/80";
		case "in progress":
		case "in_progress":
		case "pending":
			return "bg-amber-50 text-amber-700 border-amber-200/80";
		case "resolved":
			return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
		case "closed":
			return "bg-gray-100 text-gray-600 border-gray-200";
		default:
			return "bg-gray-100 text-gray-700 border-gray-200";
	}
};

export const getInitials = (name?: string): string => {
	if (!name) return "?";
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return "?";
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

export const formatRelativeTime = (dateValue?: string): string => {
	if (!dateValue) return "Just now";
	const date = new Date(dateValue);
	if (Number.isNaN(date.getTime())) return dateValue;

	const diffMs = Date.now() - date.getTime();
	const diffMins = Math.floor(diffMs / 60000);
	if (diffMins < 1) return "Just now";
	if (diffMins < 60) return `${diffMins}m ago`;
	const diffHours = Math.floor(diffMins / 60);
	if (diffHours < 24) return `${diffHours}h ago`;
	const diffDays = Math.floor(diffHours / 24);
	if (diffDays < 7) return `${diffDays}d ago`;

	return date.toLocaleDateString(undefined, {
		month: "short",
		day: "numeric",
		year: "numeric",
	});
};

export const formatFullDateTime = (dateValue?: string): string => {
	if (!dateValue) return "-";
	const date = new Date(dateValue);
	if (Number.isNaN(date.getTime())) return dateValue;
	return date.toLocaleString(undefined, {
		month: "short",
		day: "numeric",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
};

export const isImageUrl = (url?: string): boolean => {
	if (!url) return false;
	return /\.(png|jpe?g|gif|webp|svg|bmp)(\?.*)?$/i.test(url.trim());
};
