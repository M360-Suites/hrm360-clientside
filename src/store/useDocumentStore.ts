import { create } from "zustand";
import api from "../api/axios";
import { getCookie } from "../utils/cookies";

type UnknownRecord = Record<string, unknown>;

export interface DocumentFolder {
	_id: string;
	id: string;
	name: string;
	documentCount: number;
	organizationId?: string;
	createdAt?: string;
	updatedAt?: string;
}

export interface DocumentItem {
	_id: string;
	id: string;
	name: string;
	originalName?: string;
	size?: number | string;
	mimeType?: string;
	fileType?: string;
	url?: string;
	folderId?: string;
	createdAt?: string;
	updatedAt?: string;
}

export interface UploadProgressOptions {
	onProgress?: (percent: number) => void;
	signal?: AbortSignal;
	orgId?: string;
}

interface DocumentState {
	folders: DocumentFolder[];
	selectedFolderId: string | null;
	documents: DocumentItem[];
	isLoadingFolders: boolean;
	isLoadingDocuments: boolean;
	isSubmitting: boolean;
	error: string | null;

	setSelectedFolderId: (folderId: string | null) => void;
	fetchFolders: () => Promise<DocumentFolder[]>;
	createFolder: (name: string) => Promise<DocumentFolder | null>;
	fetchDocumentsByFolder: (folderId: string) => Promise<DocumentItem[]>;
	uploadDocuments: (
		folderId: string,
		files: File[],
		options?: UploadProgressOptions,
	) => Promise<DocumentItem[]>;
	uploadImages: (
		files: File | File[],
		options?: UploadProgressOptions,
	) => Promise<unknown>;
	renameDocument: (docId: string, name: string) => Promise<boolean>;
	deleteDocument: (docId: string) => Promise<boolean>;
	downloadDocument: (doc: DocumentItem) => Promise<boolean>;
	clearError: () => void;
}

const isRecord = (value: unknown): value is UnknownRecord =>
	typeof value === "object" && value !== null;

const getOrgConfig = (overrideOrgId?: string) => {
	const orgId = overrideOrgId || getCookie("orgId");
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
	const raw =
		err?.response?.data?.message ||
		err?.response?.data?.error ||
		err?.message ||
		fallback;
	if (typeof raw === "string" && raw.includes("ENOENT") && raw.includes("temp/")) {
		return "Server upload error: backend temp upload folder is missing on the server. Ask the backend team to create the 'temp/' directory on startup or use Multer memoryStorage.";
	}
	return raw;
};

const extractArrayFromResponse = (
	responseData: unknown,
	preferredKeys: string[],
): unknown[] => {
	if (Array.isArray(responseData)) return responseData;

	const root = isRecord(responseData) ? responseData : {};
	const data = root.data ?? responseData;

	if (Array.isArray(data)) return data;

	if (isRecord(data)) {
		for (const key of preferredKeys) {
			if (Array.isArray(data[key])) return data[key] as unknown[];
		}
		const firstNestedArray = Object.values(data).find((val) =>
			Array.isArray(val),
		);
		if (Array.isArray(firstNestedArray)) return firstNestedArray;
	}

	for (const key of preferredKeys) {
		if (Array.isArray(root[key])) return root[key] as unknown[];
	}

	const firstRootArray = Object.values(root).find((val) => Array.isArray(val));
	if (Array.isArray(firstRootArray)) return firstRootArray;

	return [];
};

const normalizeFolder = (raw: unknown): DocumentFolder | null => {
	if (!isRecord(raw)) return null;
	const source =
		!raw._id && !raw.id && !raw.folderId && isRecord(raw.folder)
			? raw.folder
			: raw;
	const id = String(source._id || source.id || source.folderId || "").trim();
	if (!id) return null;

	const rawCount =
		raw.documentCount ??
		raw.docCount ??
		raw.docsCount ??
		raw.filesCount ??
		raw.fileCount ??
		raw.totalDocuments ??
		raw.count ??
		source.documentCount ??
		source.docCount ??
		source.docsCount ??
		source.filesCount ??
		source.fileCount ??
		source.totalDocuments ??
		source.count ??
		(Array.isArray(source.documents)
			? source.documents.length
			: Array.isArray(source.docs)
				? source.docs.length
				: Array.isArray(source.files)
					? source.files.length
					: 0);

	return {
		_id: id,
		id,
		name: String(
			source.name || source.folderName || source.title || "Untitled Folder",
		),
		documentCount: Number.isFinite(Number(rawCount)) ? Number(rawCount) : 0,
		organizationId:
			typeof source.organizationId === "string"
				? source.organizationId
				: typeof source.orgId === "string"
					? source.orgId
					: typeof source.organization === "string"
						? source.organization
						: undefined,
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

const normalizeFolderList = (responseData: unknown): DocumentFolder[] => {
	const candidates = extractArrayFromResponse(responseData, [
		"folders",
		"folder",
		"docFolders",
		"documentFolders",
		"docs",
		"data",
		"items",
		"results",
		"records",
	]);

	return candidates
		.map(normalizeFolder)
		.filter((f): f is DocumentFolder => Boolean(f));
};

const normalizeDocument = (raw: unknown): DocumentItem | null => {
	if (!isRecord(raw)) return null;
	const id = String(raw._id || raw.id || raw.docId || "").trim();
	if (!id) return null;

	const folderField = raw.folder;
	const folderValue = isRecord(folderField)
		? folderField._id || folderField.id
		: raw.folderId || folderField;

	const rawSize = raw.size ?? raw.fileSize ?? raw.bytes;

	return {
		_id: id,
		id,
		name: String(
			raw.name ||
				raw.fileName ||
				raw.filename ||
				raw.originalName ||
				raw.title ||
				"Untitled Document",
		),
		originalName:
			typeof raw.originalName === "string"
				? raw.originalName
				: typeof raw.fileName === "string"
					? raw.fileName
					: typeof raw.filename === "string"
						? raw.filename
						: undefined,
		size:
			typeof rawSize === "number" || typeof rawSize === "string"
				? rawSize
				: undefined,
		mimeType:
			typeof raw.mimeType === "string"
				? raw.mimeType
				: typeof raw.mimetype === "string"
					? raw.mimetype
					: typeof raw.contentType === "string"
						? raw.contentType
						: undefined,
		fileType:
			typeof raw.fileType === "string"
				? raw.fileType
				: typeof raw.type === "string"
					? raw.type
					: typeof raw.format === "string"
						? raw.format
						: typeof raw.ext === "string"
							? raw.ext
							: undefined,
		url:
			typeof raw.url === "string"
				? raw.url
				: typeof raw.fileUrl === "string"
					? raw.fileUrl
					: typeof raw.secure_url === "string"
						? raw.secure_url
						: typeof raw.path === "string"
							? raw.path
							: undefined,
		folderId: folderValue ? String(folderValue) : undefined,
		createdAt:
			typeof raw.createdAt === "string"
				? raw.createdAt
				: typeof raw.created_at === "string"
					? raw.created_at
					: typeof raw.uploadedAt === "string"
						? raw.uploadedAt
						: typeof raw.date === "string"
							? raw.date
							: undefined,
		updatedAt:
			typeof raw.updatedAt === "string"
				? raw.updatedAt
				: typeof raw.updated_at === "string"
					? raw.updated_at
					: undefined,
	};
};

const normalizeDocumentList = (responseData: unknown): DocumentItem[] => {
	const candidates = extractArrayFromResponse(responseData, [
		"documents",
		"docs",
		"files",
		"data",
		"items",
		"results",
		"records",
	]);

	return candidates
		.map(normalizeDocument)
		.filter((d): d is DocumentItem => Boolean(d));
};

const extractFilenameFromDisposition = (header?: string): string | null => {
	if (!header) return null;
	const utf8Match = header.match(/filename\*=UTF-8''([^;\n]+)/i);
	if (utf8Match?.[1]) {
		try {
			return decodeURIComponent(utf8Match[1].replace(/["']/g, ""));
		} catch {
			return utf8Match[1].replace(/["']/g, "");
		}
	}
	const simpleMatch = header.match(/filename="?([^";\n]+)"?/i);
	return simpleMatch?.[1] || null;
};

const triggerBrowserDownload = (href: string, filename: string, newTab = false) => {
	const link = document.createElement("a");
	link.href = href;
	link.download = filename;
	if (newTab) {
		link.target = "_blank";
		link.rel = "noopener noreferrer";
	}
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
};

const IMAGE_UPLOAD_FIELD_NAMES = ["image", "images", "file", "files"] as const;
let cachedImageFieldName: string | null = null;

export const useDocumentStore = create<DocumentState>((set, get) => ({
	folders: [],
	selectedFolderId: null,
	documents: [],
	isLoadingFolders: false,
	isLoadingDocuments: false,
	isSubmitting: false,
	error: null,

	setSelectedFolderId: (folderId) => {
		set({ selectedFolderId: folderId });
	},

	clearError: () => set({ error: null }),

	fetchFolders: async () => {
		set({ isLoadingFolders: true, error: null });
		try {
			const response = await api.get("/doc/folder", getOrgConfig());
			const folders = normalizeFolderList(response.data);
			const currentSelected = get().selectedFolderId;
			const nextSelected =
				currentSelected && folders.some((f) => f._id === currentSelected)
					? currentSelected
					: folders[0]?._id || null;

			set({
				folders,
				selectedFolderId: nextSelected,
				isLoadingFolders: false,
				error: null,
			});

			return folders;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to fetch document folders"),
				isLoadingFolders: false,
			});
			return [];
		}
	},

	createFolder: async (name: string) => {
		const trimmed = name.trim();
		if (!trimmed) return null;

		set({ isSubmitting: true, error: null });
		try {
			const response = await api.post(
				"/doc/folder",
				{ name: trimmed },
				getOrgConfig(),
			);

			const resObj = isRecord(response.data) ? response.data : {};
			const resData = isRecord(resObj.data) ? resObj.data : {};
			const rawFolder =
				resData.folder ||
				resObj.folder ||
				resObj.data ||
				response.data;
			const created = normalizeFolder(rawFolder);

			if (created) {
				set((state) => ({
					folders: [created, ...state.folders.filter((f) => f._id !== created._id)],
					selectedFolderId: created._id,
					documents: [],
					isSubmitting: false,
					error: null,
				}));
				return created;
			}

			const refreshed = await get().fetchFolders();
			const matched =
				refreshed.find(
					(f) => f.name.toLowerCase() === trimmed.toLowerCase(),
				) || refreshed[0] || null;
			set({
				selectedFolderId: matched?._id || get().selectedFolderId,
				isSubmitting: false,
				error: null,
			});
			return matched;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to create folder"),
				isSubmitting: false,
			});
			return null;
		}
	},

	fetchDocumentsByFolder: async (folderId: string) => {
		if (!folderId) {
			set({ documents: [], isLoadingDocuments: false });
			return [];
		}

		set({ isLoadingDocuments: true, error: null });
		try {
			const response = await api.get(`/doc/${folderId}`, getOrgConfig());
			const docs = normalizeDocumentList(response.data);

			set((state) => ({
				documents: docs,
				folders: state.folders.map((folder) =>
					folder._id === folderId
						? { ...folder, documentCount: docs.length }
						: folder,
				),
				isLoadingDocuments: false,
				error: null,
			}));

			return docs;
		} catch (error: unknown) {
			set({
				documents: [],
				error: getErrorMessage(error, "Failed to fetch documents"),
				isLoadingDocuments: false,
			});
			return [];
		}
	},

	uploadDocuments: async (folderId, files, options) => {
		if (!folderId || !files.length) return [];

		set({ isSubmitting: true, error: null });
		try {
			const formData = new FormData();
			files.forEach((file) => {
				formData.append("files", file);
			});

			const response = await api.post(`/doc/${folderId}`, formData, {
				...getOrgConfig(),
				signal: options?.signal,
				onUploadProgress: (progressEvent) => {
					if (!options?.onProgress) return;
					const total = progressEvent.total || 0;
					if (total > 0) {
						const pct = Math.min(
							100,
							Math.round((progressEvent.loaded * 100) / total),
						);
						options.onProgress(pct);
					}
				},
			});

			options?.onProgress?.(100);

			const uploaded = normalizeDocumentList(response.data);
			await get().fetchDocumentsByFolder(folderId);

			set({ isSubmitting: false, error: null });
			return uploaded;
		} catch (error: unknown) {
			const errObj = error as { code?: string; name?: string };
			if (errObj?.code === "ERR_CANCELED" || errObj?.name === "CanceledError") {
				set({ isSubmitting: false });
				throw error;
			}
			set({
				error: getErrorMessage(error, "Failed to upload documents"),
				isSubmitting: false,
			});
			throw error;
		}
	},

	uploadImages: async (files, options) => {
		const fileArray = Array.isArray(files) ? files : [files];
		if (!fileArray.length) return null;

		set({ isSubmitting: true, error: null });

		const fieldNames = cachedImageFieldName
			? [
					cachedImageFieldName,
					...IMAGE_UPLOAD_FIELD_NAMES.filter((f) => f !== cachedImageFieldName),
				]
			: [...IMAGE_UPLOAD_FIELD_NAMES];
		let lastError: unknown = null;

		for (const fieldName of fieldNames) {
			try {
				const formData = new FormData();
				fileArray.forEach((file) => {
					formData.append(fieldName, file);
				});

				const response = await api.post("/doc/image", formData, {
					...getOrgConfig(options?.orgId),
					signal: options?.signal,
					onUploadProgress: (progressEvent) => {
						if (!options?.onProgress) return;
						const total = progressEvent.total || 0;
						if (total > 0) {
							const pct = Math.min(
								100,
								Math.round((progressEvent.loaded * 100) / total),
							);
							options.onProgress(pct);
						}
					},
				});

				cachedImageFieldName = fieldName;
				options?.onProgress?.(100);
				set({ isSubmitting: false, error: null });
				return response.data?.data ?? response.data;
			} catch (error: unknown) {
				lastError = error;
				const errMsg = getErrorMessage(error, "").toLowerCase();
				if (errMsg.includes("unexpected field")) {
					continue;
				}
				break;
			}
		}

		set({
			error: getErrorMessage(lastError, "Failed to upload images"),
			isSubmitting: false,
		});
		throw lastError;
	},

	renameDocument: async (docId, name) => {
		const trimmed = name.trim();
		if (!docId || !trimmed) return false;

		set({ isSubmitting: true, error: null });
		try {
			const response = await api.put(
				`/doc/${docId}`,
				{ name: trimmed },
				getOrgConfig(),
			);
			const resObj = isRecord(response.data) ? response.data : {};
			const resData = isRecord(resObj.data) ? resObj.data : {};
			const updated = normalizeDocument(
				resData.document || resObj.document || resObj.data || response.data,
			);

			set((state) => ({
				documents: state.documents.map((doc) =>
					doc._id === docId
						? {
								...doc,
								...(updated || {}),
								name: updated?.name || trimmed,
							}
						: doc,
				),
				isSubmitting: false,
				error: null,
			}));

			return true;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to rename document"),
				isSubmitting: false,
			});
			return false;
		}
	},

	deleteDocument: async (docId) => {
		if (!docId) return false;

		set({ isSubmitting: true, error: null });
		try {
			await api.delete(`/doc/${docId}`, getOrgConfig());

			set((state) => {
				const target = state.documents.find((d) => d._id === docId);
				const folderId = target?.folderId || state.selectedFolderId;
				const remaining = state.documents.filter((d) => d._id !== docId);

				return {
					documents: remaining,
					folders: folderId
						? state.folders.map((folder) =>
								folder._id === folderId
									? {
											...folder,
											documentCount: Math.max(
												0,
												folder.documentCount > 0
													? folder.documentCount - 1
													: remaining.length,
											),
										}
									: folder,
							)
						: state.folders,
					isSubmitting: false,
					error: null,
				};
			});

			return true;
		} catch (error: unknown) {
			set({
				error: getErrorMessage(error, "Failed to delete document"),
				isSubmitting: false,
			});
			return false;
		}
	},

	downloadDocument: async (doc) => {
		const docId = doc._id || doc.id;
		if (!docId) return false;

		try {
			const response = await api.get(`/doc/${docId}/download`, {
				...getOrgConfig(),
				responseType: "blob",
			});

			const contentType = String(
				response.headers?.["content-type"] || "",
			).toLowerCase();

			if (contentType.includes("application/json")) {
				const text = await (response.data as Blob).text();
				const parsed = JSON.parse(text) as UnknownRecord;
				const parsedData = isRecord(parsed.data) ? parsed.data : {};
				const downloadUrl =
					(typeof parsed.downloadUrl === "string" && parsed.downloadUrl) ||
					(typeof parsed.url === "string" && parsed.url) ||
					(typeof parsed.fileUrl === "string" && parsed.fileUrl) ||
					(typeof parsedData.downloadUrl === "string" && parsedData.downloadUrl) ||
					(typeof parsedData.url === "string" && parsedData.url) ||
					(typeof parsedData.fileUrl === "string" && parsedData.fileUrl) ||
					(typeof parsed.data === "string" ? parsed.data : null);

				if (downloadUrl) {
					triggerBrowserDownload(downloadUrl, doc.name || "document", true);
					return true;
				}
				if (doc.url) {
					triggerBrowserDownload(doc.url, doc.name || "document", true);
					return true;
				}
				throw new Error("Download URL was not returned by the server.");
			}

			const blob = new Blob([response.data], {
				type: contentType || doc.mimeType || "application/octet-stream",
			});
			const objectUrl = URL.createObjectURL(blob);
			const dispositionName = extractFilenameFromDisposition(
				response.headers?.["content-disposition"],
			);
			triggerBrowserDownload(objectUrl, dispositionName || doc.name || "document");
			window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
			return true;
		} catch (error: unknown) {
			if (doc.url) {
				triggerBrowserDownload(doc.url, doc.name || "document", true);
				return true;
			}
			set({
				error: getErrorMessage(error, "Failed to download document"),
			});
			return false;
		}
	},
}));
