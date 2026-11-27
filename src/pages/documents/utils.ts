export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export const formatFileSize = (size?: number | string): string => {
	if (size === undefined || size === null || size === "") return "";
	if (typeof size === "string") {
		const trimmed = size.trim();
		if (!trimmed) return "";
		const asNum = Number(trimmed);
		if (Number.isNaN(asNum)) {
			return trimmed;
		}
		size = asNum;
	}

	if (size <= 0) return "0KB";
	if (size < 1024) return `${size}B`;
	const kb = size / 1024;
	if (kb < 1024) return `${Math.round(kb)}KB`;
	const mb = kb / 1024;
	return `${mb % 1 === 0 ? mb.toFixed(0) : mb.toFixed(1)}MB`;
};

export const formatDocDate = (dateValue?: string): string => {
	if (!dateValue) return "";
	const date = new Date(dateValue);
	if (Number.isNaN(date.getTime())) return String(dateValue);
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
};

export type FileCategory = "pdf" | "doc" | "sheet" | "image" | "other";

export const getFileCategory = (name?: string, mimeType?: string): FileCategory => {
	const lowerName = (name || "").toLowerCase();
	const lowerMime = (mimeType || "").toLowerCase();

	if (lowerMime.includes("pdf") || /\.pdf(\b|$)/i.test(lowerName)) {
		return "pdf";
	}
	if (
		lowerMime.includes("word") ||
		lowerMime.includes("document") ||
		/\.(doc|docx|rtf|txt)(\b|$)/i.test(lowerName)
	) {
		return "doc";
	}
	if (
		lowerMime.includes("sheet") ||
		lowerMime.includes("excel") ||
		lowerMime.includes("csv") ||
		/\.(xls|xlsx|csv)(\b|$)/i.test(lowerName)
	) {
		return "sheet";
	}
	if (
		lowerMime.startsWith("image/") ||
		/\.(png|jpe?g|gif|webp|svg|bmp)(\b|$)/i.test(lowerName)
	) {
		return "image";
	}
	return "other";
};

export const buildPaginationRange = (
	currentPage: number,
	totalPages: number,
): (number | "...")[] => {
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, i) => i + 1);
	}

	if (currentPage <= 3) {
		return [1, 2, 3, "...", totalPages - 2, totalPages - 1, totalPages];
	}

	if (currentPage >= totalPages - 2) {
		return [1, 2, 3, "...", totalPages - 2, totalPages - 1, totalPages];
	}

	return [
		1,
		"...",
		currentPage - 1,
		currentPage,
		currentPage + 1,
		"...",
		totalPages,
	];
};
