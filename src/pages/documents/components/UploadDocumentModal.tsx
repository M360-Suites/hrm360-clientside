import { useEffect, useRef, useState } from "react";
import { CloudUpload, FileText, FolderPlus, Loader2, X, XCircle } from "lucide-react";
import type { DocumentFolder } from "../../../store/useDocumentStore";
import { MAX_UPLOAD_SIZE_BYTES, formatFileSize } from "../utils";
import { FileTypeIcon } from "./FileTypeIcon";

interface UploadQueueItem {
	id: string;
	file: File;
	progress: number;
	status: "uploading" | "done" | "error";
	error?: string;
	controller?: AbortController;
}

interface UploadDocumentModalProps {
	isOpen: boolean;
	folders: DocumentFolder[];
	activeFolderId: string | null;
	onClose: () => void;
	onCreateFolderClick: () => void;
	onUploadFiles: (
		folderId: string,
		files: File[],
		onProgress: (percent: number) => void,
		signal: AbortSignal,
	) => Promise<void>;
}

export const UploadDocumentModal = ({
	isOpen,
	folders,
	activeFolderId,
	onClose,
	onCreateFolderClick,
	onUploadFiles,
}: UploadDocumentModalProps) => {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const [targetFolderId, setTargetFolderId] = useState<string>(
		activeFolderId || folders[0]?._id || "",
	);
	const [urlInput, setUrlInput] = useState("");
	const [isDragging, setIsDragging] = useState(false);
	const [isFetchingUrl, setIsFetchingUrl] = useState(false);
	const [errorMessage, setErrorMessage] = useState("");
	const [uploads, setUploads] = useState<UploadQueueItem[]>([]);

	const isAnyUploading =
		isFetchingUrl || uploads.some((item) => item.status === "uploading");

	useEffect(() => {
		if (!isOpen) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isOpen, onClose]);

	if (!isOpen) return null;

	const startUploadForFiles = async (selectedFiles: File[]) => {
		if (!selectedFiles.length) return;

		const folderId = targetFolderId || activeFolderId || folders[0]?._id;
		if (!folderId) {
			setErrorMessage("Please create a folder first before uploading documents.");
			return;
		}

		const oversized = selectedFiles.filter(
			(file) => file.size > MAX_UPLOAD_SIZE_BYTES,
		);
		const validFiles = selectedFiles.filter(
			(file) => file.size <= MAX_UPLOAD_SIZE_BYTES,
		);

		if (oversized.length > 0) {
			setErrorMessage(
				`${oversized.map((f) => f.name).join(", ")} exceeds the 5MB limit.`,
			);
		} else {
			setErrorMessage("");
		}

		if (!validFiles.length) return;

		const controller = new AbortController();
		const newItems: UploadQueueItem[] = validFiles.map((file, idx) => ({
			id: `${Date.now()}-${idx}-${file.name}`,
			file,
			progress: 5,
			status: "uploading",
			controller,
		}));

		const itemIds = new Set(newItems.map((item) => item.id));
		setUploads((prev) => [...newItems, ...prev]);

		try {
			await onUploadFiles(
				folderId,
				validFiles,
				(percent) => {
					setUploads((prev) =>
						prev.map((item) =>
							itemIds.has(item.id)
								? { ...item, progress: Math.max(5, percent) }
								: item,
						),
					);
				},
				controller.signal,
			);

			setUploads((prev) =>
				prev.map((item) =>
					itemIds.has(item.id)
						? { ...item, progress: 100, status: "done" }
						: item,
				),
			);

			window.setTimeout(() => {
				onClose();
			}, 450);
		} catch (error: unknown) {
			const errObj = error as {
				code?: string;
				name?: string;
				message?: string;
				response?: { data?: { message?: string } };
			};
			if (errObj?.code === "ERR_CANCELED" || errObj?.name === "CanceledError") {
				setUploads((prev) => prev.filter((item) => !itemIds.has(item.id)));
				return;
			}
			const msg =
				errObj?.response?.data?.message ||
				errObj?.message ||
				"Upload failed. Please try again.";
			setErrorMessage(msg);
			setUploads((prev) =>
				prev.map((item) =>
					itemIds.has(item.id)
						? { ...item, status: "error", error: msg }
						: item,
				),
			);
		}
	};

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const fileList = e.target.files ? Array.from(e.target.files) : [];
		if (fileList.length) {
			void startUploadForFiles(fileList);
		}
		e.target.value = "";
	};

	const handleDrop = (e: React.DragEvent) => {
		e.preventDefault();
		setIsDragging(false);
		if (isAnyUploading) return;
		const droppedFiles = Array.from(e.dataTransfer.files || []);
		if (droppedFiles.length) {
			void startUploadForFiles(droppedFiles);
		}
	};

	const handleUrlUpload = async (e: React.FormEvent) => {
		e.preventDefault();
		const trimmedUrl = urlInput.trim();
		if (!trimmedUrl) {
			setErrorMessage("Please enter a valid document URL.");
			return;
		}

		try {
			new URL(trimmedUrl);
		} catch {
			setErrorMessage("Please enter a valid URL starting with http:// or https://");
			return;
		}

		setErrorMessage("");
		setIsFetchingUrl(true);

		try {
			const response = await fetch(trimmedUrl);
			if (!response.ok) {
				throw new Error(`Unable to fetch file from URL (status ${response.status}).`);
			}
			const blob = await response.blob();
			if (blob.size > MAX_UPLOAD_SIZE_BYTES) {
				throw new Error("The remote file exceeds the 5MB limit.");
			}

			const parsedUrl = new URL(trimmedUrl);
			const pathPart = parsedUrl.pathname.split("/").filter(Boolean).pop();
			const inferredName =
				pathPart && pathPart.includes(".")
					? decodeURIComponent(pathPart)
					: `document-${Date.now()}`;

			const file = new File([blob], inferredName, {
				type: blob.type || "application/octet-stream",
			});

			setIsFetchingUrl(false);
			setUrlInput("");
			await startUploadForFiles([file]);
		} catch (err: unknown) {
			setIsFetchingUrl(false);
			const message = err instanceof Error ? err.message : "";
			setErrorMessage(
				message.includes("5MB") || message.includes("status")
					? message
					: "Could not fetch this URL directly (CORS or network restriction). Please download the file and upload it from your device.",
			);
		}
	};

	const handleRemoveOrCancel = (item: UploadQueueItem) => {
		if (item.status === "uploading" && item.controller) {
			item.controller.abort();
		}
		setUploads((prev) => prev.filter((u) => u.id !== item.id));
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-white/65 backdrop-blur-[3px] p-4"
			onClick={() => !isAnyUploading && onClose()}
		>
			<div
				className="relative w-full max-w-[540px] rounded-2xl border border-gray-100 bg-white p-6 sm:p-8 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.14)] animate-in fade-in zoom-in-95 duration-150"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="flex justify-end mb-2">
					<button
						type="button"
						onClick={onClose}
						disabled={isAnyUploading}
						className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EEFF] px-3 py-1 text-xs font-medium text-[#6D28D9] hover:bg-[#E9DFFF] transition-colors disabled:opacity-50"
					>
						Close
						<XCircle size={13} />
					</button>
				</div>

				<div className="flex items-center gap-2.5">
					<span className="w-5 h-5 rounded-md bg-[#4B00E0] text-white flex items-center justify-center shrink-0">
						<FileText size={12} />
					</span>
					<h2 className="text-xl font-semibold text-gray-900">
						Upload Document
					</h2>
				</div>

				<p className="mt-2 text-sm text-gray-500">
					You&apos;re about to upload a document
				</p>

				{folders.length === 0 ? (
					<div className="mt-6 rounded-2xl border border-amber-100 bg-amber-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
						<p className="text-xs text-amber-800">
							Create a folder first so you have a destination to upload documents into.
						</p>
						<button
							type="button"
							onClick={() => {
								onClose();
								onCreateFolderClick();
							}}
							className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#3B00CC] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3100A8] transition-colors"
						>
							<FolderPlus size={14} />
							Create folder
						</button>
					</div>
				) : folders.length > 1 ? (
					<div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-[#FAFAFC] px-3.5 py-2">
						<span className="text-xs font-medium text-gray-500">
							Destination folder
						</span>
						<select
							value={targetFolderId}
							disabled={isAnyUploading}
							onChange={(e) => setTargetFolderId(e.target.value)}
							className="bg-transparent text-xs font-semibold text-[#5B21B6] outline-none cursor-pointer disabled:opacity-50 max-w-[200px] truncate"
						>
							{folders.map((folder) => (
								<option key={folder._id} value={folder._id}>
									{folder.name}
								</option>
							))}
						</select>
					</div>
				) : null}

				{/* Dropzone */}
				<div
					onDragOver={(e) => {
						e.preventDefault();
						if (!isAnyUploading && folders.length > 0) setIsDragging(true);
					}}
					onDragLeave={() => setIsDragging(false)}
					onDrop={handleDrop}
					onClick={() => {
						if (!isAnyUploading && folders.length > 0) {
							fileInputRef.current?.click();
						}
					}}
					className={`mt-6 rounded-2xl border-2 border-dashed py-9 px-6 text-center transition-all ${
						isAnyUploading || folders.length === 0
							? "border-gray-200 bg-[#FAFAFA] cursor-not-allowed"
							: isDragging
								? "border-[#6D28D9] bg-[#EFE8FF] cursor-pointer"
								: "border-[#E3D8FF] bg-[#F7F4FF] hover:bg-[#F1EBFF] cursor-pointer"
					}`}
				>
					<input
						ref={fileInputRef}
						type="file"
						multiple
						onChange={handleFileChange}
						disabled={isAnyUploading || folders.length === 0}
						className="hidden"
					/>
					<div className="flex flex-col items-center">
						<CloudUpload
							size={30}
							className={
								isAnyUploading || folders.length === 0
									? "text-gray-300"
									: "text-[#8B5CF6]"
							}
						/>
						<p
							className={`mt-3 text-sm font-medium ${
								isAnyUploading || folders.length === 0
									? "text-gray-400"
									: "text-gray-800"
							}`}
						>
							Upload a document
						</p>
						<p
							className={`mt-1 text-xs font-medium ${
								isAnyUploading || folders.length === 0
									? "text-gray-300"
									: "text-[#6D28D9]"
							}`}
						>
							Not more than 5mb
						</p>
					</div>
				</div>

				{/* Upload with URL */}
				<form onSubmit={handleUrlUpload} className="mt-5">
					<label
						htmlFor="document-url-input"
						className="block text-xs font-medium text-gray-600 mb-2"
					>
						or upload with url
					</label>
					<div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-1.5 pl-3.5 transition-all focus-within:border-[#6D28D9] focus-within:ring-2 focus-within:ring-[#6D28D9]/10">
						<input
							id="document-url-input"
							type="url"
							value={urlInput}
							disabled={isAnyUploading || folders.length === 0}
							onChange={(e) => {
								setUrlInput(e.target.value);
								if (errorMessage) setErrorMessage("");
							}}
							placeholder="https://icon-sets.iconify.design/?query=document"
							className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-gray-800 placeholder:text-gray-300 outline-none disabled:text-gray-400"
						/>
						<button
							type="submit"
							disabled={
								isAnyUploading || folders.length === 0 || !urlInput.trim()
							}
							className={`shrink-0 rounded-lg px-5 py-2.5 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
								isAnyUploading || folders.length === 0
									? "bg-[#E2E2E2] text-white cursor-not-allowed"
									: "bg-[#6C3BF4] hover:bg-[#5B21B6] text-white disabled:bg-[#E2E2E2] disabled:text-white"
							}`}
						>
							{isFetchingUrl && (
								<Loader2 size={13} className="animate-spin" />
							)}
							Upload
						</button>
					</div>
				</form>

				{errorMessage && (
					<p className="mt-3 rounded-xl bg-rose-50 border border-rose-100 px-3.5 py-2 text-xs text-rose-600">
						{errorMessage}
					</p>
				)}

				{/* Active upload progress cards */}
				{uploads.length > 0 && (
					<div className="mt-5 space-y-3 max-h-52 overflow-y-auto pr-0.5">
						{uploads.map((item) => (
							<div
								key={item.id}
								className="relative rounded-xl border border-gray-100 bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)]"
							>
								<button
									type="button"
									onClick={() => handleRemoveOrCancel(item)}
									aria-label={`Cancel or remove ${item.file.name}`}
									className="absolute right-3 top-2.5 p-1 text-gray-400 hover:text-gray-600 transition-colors"
								>
									<X size={13} />
								</button>

								<div className="flex items-center gap-3 pr-6">
									<FileTypeIcon
										name={item.file.name}
										mimeType={item.file.type}
										size="sm"
									/>
									<div className="min-w-0 flex-1">
										<p className="text-sm font-medium text-gray-800 truncate">
											{item.file.name}
										</p>
										<p className="text-xs text-gray-400 mt-0.5">
											{formatFileSize(item.file.size)}
										</p>
									</div>
								</div>

								<div className="mt-3.5 flex items-center gap-3">
									<div className="h-2 flex-1 rounded-full bg-gray-100 overflow-hidden">
										<div
											className={`h-full rounded-full transition-all duration-200 ${
												item.status === "error"
													? "bg-rose-500"
													: item.status === "done"
														? "bg-emerald-500"
														: "bg-[#4B00E0]"
											}`}
											style={{ width: `${item.progress}%` }}
										/>
									</div>
									<span className="text-xs font-medium text-gray-500 tabular-nums w-9 text-right">
										{item.progress}%
									</span>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
};
