import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	AlertCircle,
	ArrowLeft,
	ArrowRight,
	CheckCircle2,
	ChevronLeft,
	ChevronRight,
	Download,
	Folder,
	Loader2,
	MoreVertical,
	Plus,
	Search,
	TextCursorInput,
	Trash2,
	Upload,
} from "lucide-react";
import {
	useDocumentStore,
	type DocumentItem,
} from "../../store/useDocumentStore";
import { FileTypeIcon } from "./components/FileTypeIcon";
import { CreateFolderModal } from "./components/CreateFolderModal";
import { UploadDocumentModal } from "./components/UploadDocumentModal";
import { RenameDocumentModal } from "./components/RenameDocumentModal";
import { DeleteDocumentModal } from "./components/DeleteDocumentModal";
import {
	buildPaginationRange,
	formatDocDate,
	formatFileSize,
} from "./utils";

const ITEMS_PER_PAGE = 8;

type ToastState = {
	type: "success" | "error";
	message: string;
} | null;

export default function Documents() {
	const {
		folders,
		selectedFolderId,
		documents,
		isLoadingFolders,
		isLoadingDocuments,
		isSubmitting,
		error,
		setSelectedFolderId,
		fetchFolders,
		createFolder,
		fetchDocumentsByFolder,
		uploadDocuments,
		renameDocument,
		deleteDocument,
		downloadDocument,
		clearError,
	} = useDocumentStore();

	const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
	const [searchQuery, setSearchQuery] = useState("");
	const [currentPage, setCurrentPage] = useState(1);

	const [showCreateFolder, setShowCreateFolder] = useState(false);
	const [showUploadModal, setShowUploadModal] = useState(false);
	const [renamingDoc, setRenamingDoc] = useState<DocumentItem | null>(null);
	const [deletingDoc, setDeletingDoc] = useState<DocumentItem | null>(null);
	const [openMenuDocId, setOpenMenuDocId] = useState<string | null>(null);
	const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
	const [toast, setToast] = useState<ToastState>(null);

	const menuContainerRef = useRef<HTMLDivElement | null>(null);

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
		const timer = window.setTimeout(() => clearError(), 3500);
		return () => window.clearTimeout(timer);
	}, [error, clearError]);

	const activeToast: ToastState =
		toast || (error ? { type: "error", message: error } : null);

	// Initial folder fetch
	useEffect(() => {
		void fetchFolders();
	}, [fetchFolders]);

	// Fetch documents whenever active folder changes
	useEffect(() => {
		if (selectedFolderId) {
			void fetchDocumentsByFolder(selectedFolderId);
		}
	}, [selectedFolderId, fetchDocumentsByFolder]);

	// Close action menu on outside click or Escape
	useEffect(() => {
		if (!openMenuDocId) return;

		const handleClickOutside = (event: MouseEvent) => {
			if (
				menuContainerRef.current &&
				!menuContainerRef.current.contains(event.target as Node)
			) {
				setOpenMenuDocId(null);
			}
		};

		const handleEscape = (event: KeyboardEvent) => {
			if (event.key === "Escape") setOpenMenuDocId(null);
		};

		document.addEventListener("mousedown", handleClickOutside);
		window.addEventListener("keydown", handleEscape);
		return () => {
			document.removeEventListener("mousedown", handleClickOutside);
			window.removeEventListener("keydown", handleEscape);
		};
	}, [openMenuDocId]);

	const filteredDocuments = useMemo(() => {
		const query = searchQuery.trim().toLowerCase();
		if (!query) return documents;
		return documents.filter((doc) => {
			const nameMatch = doc.name.toLowerCase().includes(query);
			const typeMatch = (doc.fileType || doc.mimeType || "")
				.toLowerCase()
				.includes(query);
			return nameMatch || typeMatch;
		});
	}, [documents, searchQuery]);

	const totalPages = Math.max(
		1,
		Math.ceil(filteredDocuments.length / ITEMS_PER_PAGE),
	);

	const safeCurrentPage = Math.min(currentPage, totalPages);

	const paginatedDocuments = useMemo(() => {
		const start = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
		return filteredDocuments.slice(start, start + ITEMS_PER_PAGE);
	}, [filteredDocuments, safeCurrentPage]);

	const pageRange = useMemo(
		() => buildPaginationRange(safeCurrentPage, totalPages),
		[safeCurrentPage, totalPages],
	);

	const handleCreateFolder = async (name: string) => {
		const created = await createFolder(name);
		if (created) {
			setShowCreateFolder(false);
			showToast("success", `Folder "${created.name}" created.`);
		}
	};

	const handleUploadFiles = async (
		folderId: string,
		files: File[],
		onProgress: (percent: number) => void,
		signal: AbortSignal,
	) => {
		await uploadDocuments(folderId, files, { onProgress, signal });
		if (folderId !== selectedFolderId) {
			setSelectedFolderId(folderId);
		}
		showToast(
			"success",
			files.length === 1
				? `"${files[0].name}" uploaded successfully.`
				: `${files.length} documents uploaded successfully.`,
		);
	};

	const handleRenameDocument = async (docId: string, newName: string) => {
		const success = await renameDocument(docId, newName);
		if (success) {
			setRenamingDoc(null);
			showToast("success", "Document renamed successfully.");
		}
	};

	const handleDeleteDocument = async (docId: string) => {
		const success = await deleteDocument(docId);
		if (success) {
			setDeletingDoc(null);
			showToast("success", "Document deleted successfully.");
		}
	};

	const handleDownloadDocument = async (doc: DocumentItem) => {
		setOpenMenuDocId(null);
		setDownloadingDocId(doc._id);
		const success = await downloadDocument(doc);
		setDownloadingDocId(null);
		if (success) {
			showToast("success", `Downloading "${doc.name}"...`);
		}
	};

	const handleOpenUpload = () => {
		setShowUploadModal(true);
	};

	const renderDocMeta = (doc: DocumentItem) => {
		const parts: string[] = [];
		const formattedSize = formatFileSize(doc.size);
		const formattedDate = formatDocDate(doc.createdAt || doc.updatedAt);
		if (formattedSize) parts.push(formattedSize);
		if (formattedDate) parts.push(formattedDate);
		return parts.join(" - ") || "Document";
	};

	const hasFolders = folders.length > 0;
	const isSearching = searchQuery.trim().length > 0;

	return (
		<div className="mx-auto max-w-[1400px] min-h-[calc(100dvh-7.5rem)] rounded-2xl bg-white p-4 sm:p-6 lg:p-7 border border-gray-100/80 shadow-[0_1px_3px_rgba(15,23,42,0.02)] flex flex-col">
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
			<div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
				<div>
					<h1 className="text-xl sm:text-2xl font-semibold text-gray-900 tracking-tight">
						Documents
					</h1>
					<p className="mt-1 text-sm text-gray-500">
						Manage your contracts, policies, and records
					</p>
				</div>

				<button
					type="button"
					onClick={handleOpenUpload}
					className="self-start sm:self-auto inline-flex items-center gap-2 rounded-xl bg-[#F3EEFF] hover:bg-[#E9DFFF] px-5 py-2.5 text-sm font-medium text-[#6D28D9] transition-colors"
				>
					<Upload size={16} />
					Upload document
				</button>
			</div>

			{/* Main Two-Column Content */}
			<div className="flex flex-col lg:flex-row gap-5 flex-1 min-h-0">
				{/* Left Folders Sidebar */}
				<aside
					className={`relative rounded-2xl bg-[#FAFAFC] border border-gray-100/90 transition-all duration-200 shrink-0 flex flex-col ${
						sidebarCollapsed
							? "lg:w-14 p-3 items-center"
							: "w-full lg:w-[250px] p-4 sm:p-5"
					}`}
				>
					{/* Collapse/Expand Toggle Button (Desktop) */}
					<button
						type="button"
						onClick={() => setSidebarCollapsed((prev) => !prev)}
						aria-label={
							sidebarCollapsed ? "Expand folders panel" : "Collapse folders panel"
						}
						className="hidden lg:flex absolute -right-3.5 top-4 z-10 w-7 h-7 rounded-full bg-white border border-gray-200 shadow-xs items-center justify-center text-gray-500 hover:text-gray-800 hover:border-gray-300 transition-colors"
					>
						{sidebarCollapsed ? (
							<ChevronRight size={15} />
						) : (
							<ChevronLeft size={15} />
						)}
					</button>

					{sidebarCollapsed ? (
						<div className="hidden lg:flex flex-col items-center gap-3 pt-10">
							<button
								type="button"
								onClick={() => setSidebarCollapsed(false)}
								title="Expand folders"
								className="w-9 h-9 rounded-xl bg-[#EBE3FF] text-[#5B21B6] flex items-center justify-center"
							>
								<Folder size={17} />
							</button>
							<button
								type="button"
								onClick={() => setShowCreateFolder(true)}
								title="Add folder"
								className="w-9 h-9 rounded-xl border border-dashed border-gray-300 text-gray-500 hover:border-[#6D28D9] hover:text-[#6D28D9] flex items-center justify-center transition-colors"
							>
								<Plus size={16} />
							</button>
						</div>
					) : (
						<>
							<h2 className="text-base font-semibold text-gray-900 mb-5">
								{hasFolders ? `Folders (${folders.length})` : "Folders"}
							</h2>

							{isLoadingFolders && !hasFolders ? (
								<div className="flex-1 flex items-center justify-center py-14">
									<Loader2
										size={24}
										className="animate-spin text-[#6D28D9]"
									/>
								</div>
							) : !hasFolders ? (
								/* Empty Folders State */
								<div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
									<img
										src="/docillustration.png"
										alt="No folders yet"
										className="w-40 h-auto object-contain select-none"
									/>
									<p className="mt-4 text-xs text-gray-500 max-w-[175px] leading-relaxed">
										Your documents folder will appear here
									</p>
									<button
										type="button"
										onClick={() => setShowCreateFolder(true)}
										className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#F1EAFF] hover:bg-[#E7DCFF] px-4 py-2.5 text-xs font-medium text-[#6D28D9] transition-colors"
									>
										<Plus size={15} />
										Create a folder
									</button>
								</div>
							) : (
								/* Populated Folders List */
								<div className="flex flex-col flex-1 min-h-0">
									<div className="space-y-2.5 overflow-y-auto pr-0.5 max-h-[300px] lg:max-h-[calc(100dvh-23rem)]">
										{folders.map((folder) => {
											const isActive = folder._id === selectedFolderId;
											return (
												<button
													key={folder._id}
													type="button"
													onClick={() => {
														setSelectedFolderId(folder._id);
														setSearchQuery("");
														setCurrentPage(1);
													}}
													className={`w-full flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors text-left ${
														isActive
															? "bg-[#EBE3FF] text-[#5B21B6]"
															: "bg-white text-gray-700 hover:bg-gray-100/70 border border-gray-100/80"
													}`}
												>
													<span className="flex items-center gap-2.5 min-w-0">
														<Folder
															size={16}
															className={
																isActive
																	? "text-[#6D28D9] shrink-0"
																	: "text-gray-400 shrink-0"
															}
														/>
														<span className="truncate">{folder.name}</span>
													</span>
													<span
														className={`text-xs font-semibold tabular-nums shrink-0 ${
															isActive ? "text-[#5B21B6]" : "text-gray-500"
														}`}
													>
														{folder.documentCount}
													</span>
												</button>
											);
										})}
									</div>

									<button
										type="button"
										onClick={() => setShowCreateFolder(true)}
										className="mt-5 w-full rounded-xl border border-dashed border-gray-300 bg-transparent hover:border-[#6D28D9] hover:bg-[#F7F4FF] hover:text-[#6D28D9] py-2.5 px-4 text-xs font-medium text-gray-700 inline-flex items-center justify-center gap-1.5 transition-colors"
									>
										<Plus size={15} />
										Add folder
									</button>
								</div>
							)}
						</>
					)}
				</aside>

				{/* Right Documents Panel */}
				<section className="flex-1 min-w-0 flex flex-col">
					{/* Search Bar Wrapper */}
					<div className="rounded-2xl bg-[#FAFAFC] border border-gray-100/90 p-2.5 sm:p-3 mb-4">
						<div className="flex items-center gap-2.5 rounded-xl border border-gray-200 bg-white px-3.5 h-11 focus-within:border-[#6D28D9] focus-within:ring-2 focus-within:ring-[#6D28D9]/10 transition-all">
							<Search size={17} className="text-gray-400 shrink-0" />
							<input
								type="text"
								value={searchQuery}
								onChange={(e) => {
									setSearchQuery(e.target.value);
									setCurrentPage(1);
								}}
								placeholder="Search documents.."
								className="w-full bg-transparent text-sm text-gray-800 placeholder:text-gray-400 outline-none"
							/>
							{isSearching && (
								<button
									type="button"
									onClick={() => {
										setSearchQuery("");
										setCurrentPage(1);
									}}
									className="text-xs font-medium text-gray-400 hover:text-gray-600 shrink-0"
								>
									Clear
								</button>
							)}
						</div>
					</div>

					{/* Documents Body */}
					<div className="flex-1 flex flex-col justify-between">
						{isLoadingDocuments ? (
							<div className="flex-1 flex flex-col items-center justify-center py-20">
								<Loader2 size={28} className="animate-spin text-[#6D28D9]" />
								<p className="mt-3 text-sm text-gray-400">
									Loading documents...
								</p>
							</div>
						) : paginatedDocuments.length === 0 ? (
							/* Empty Documents / Empty Folder State */
							<div className="flex-1 flex flex-col items-center justify-center py-12 sm:py-16 text-center px-4">
								<img
									src="/emptydoc.png"
									alt="No documents"
									className="w-52 sm:w-60 h-auto object-contain select-none"
								/>
								<h3 className="mt-4 text-base font-semibold text-gray-800">
									{!hasFolders
										? "No documents here"
										: isSearching
											? "No matching documents"
											: "Folder is empty"}
								</h3>
								<p className="mt-1.5 text-sm text-gray-500 max-w-[230px] leading-relaxed">
									{isSearching
										? "Try searching with a different document name"
										: "upload documents to get started"}
								</p>
								{isSearching ? (
									<button
										type="button"
										onClick={() => setSearchQuery("")}
										className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#F3EEFF] hover:bg-[#E9DFFF] px-5 py-2.5 text-sm font-medium text-[#6D28D9] transition-colors"
									>
										Clear search
									</button>
								) : (
									<button
										type="button"
										onClick={handleOpenUpload}
										className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#F3EEFF] hover:bg-[#E9DFFF] px-5 py-2.5 text-sm font-medium text-[#6D28D9] transition-colors"
									>
										<Upload size={16} />
										Upload document
									</button>
								)}
							</div>
						) : (
							<>
								{/* Documents List */}
								<div className="divide-y divide-gray-100 rounded-2xl bg-white">
									{paginatedDocuments.map((doc, rowIndex) => {
										const isMenuOpen = openMenuDocId === doc._id;
										const isDownloading = downloadingDocId === doc._id;
										const openUpward =
											paginatedDocuments.length >= 4 &&
											rowIndex >= paginatedDocuments.length - 2;

										return (
											<div
												key={doc._id}
												className="flex items-center justify-between gap-3 py-4 px-2 sm:px-3 hover:bg-gray-50/70 rounded-xl transition-colors"
											>
												<div className="flex items-center gap-3.5 min-w-0 flex-1">
													<FileTypeIcon
														name={doc.name}
														mimeType={doc.mimeType}
														size="md"
													/>
													<div className="min-w-0 flex-1">
														<p className="text-sm font-medium text-gray-800 truncate">
															{doc.name}
														</p>
														<p className="mt-0.5 text-xs text-gray-400 truncate">
															{renderDocMeta(doc)}
														</p>
													</div>
												</div>

												{/* Row Action Trigger & Popover */}
												<div
													className="relative shrink-0"
													ref={isMenuOpen ? menuContainerRef : undefined}
												>
													<button
														type="button"
														onClick={() =>
															setOpenMenuDocId(isMenuOpen ? null : doc._id)
														}
														disabled={isDownloading}
														aria-label={`Actions for ${doc.name}`}
														className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors"
													>
														{isDownloading ? (
															<Loader2
																size={16}
																className="animate-spin text-[#6D28D9]"
															/>
														) : (
															<MoreVertical size={17} />
														)}
													</button>

													{isMenuOpen && (
														<div
															className={`absolute right-0 w-48 rounded-2xl border border-gray-100 bg-white p-2 shadow-[0_14px_36px_-8px_rgba(15,23,42,0.16)] z-30 animate-in fade-in duration-100 space-y-1 ${
																openUpward
																	? "bottom-full mb-1.5 slide-in-from-bottom-1"
																	: "top-full mt-1.5 slide-in-from-top-1"
															}`}
														>
															<button
																type="button"
																onClick={() => {
																	setOpenMenuDocId(null);
																	setRenamingDoc(doc);
																}}
																className="w-full flex items-center justify-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#2563EB] hover:bg-blue-50/70 transition-colors"
															>
																<TextCursorInput size={16} />
																Rename file
															</button>

															<button
																type="button"
																onClick={() => void handleDownloadDocument(doc)}
																className="w-full flex items-center justify-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#2563EB] hover:bg-blue-50/70 transition-colors"
															>
																<Download size={16} />
																Download file
															</button>

															<button
																type="button"
																onClick={() => {
																	setOpenMenuDocId(null);
																	setDeletingDoc(doc);
																}}
																className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#FDECEC] hover:bg-[#FADADA] px-3.5 py-2.5 text-sm font-medium text-[#DC2626] transition-colors"
															>
																<Trash2 size={16} />
																Delete file
															</button>
														</div>
													)}
												</div>
											</div>
										);
									})}
								</div>

								{/* Pagination Bar */}
								<div className="mt-6 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
									<button
										type="button"
										onClick={() =>
											setCurrentPage(Math.max(1, safeCurrentPage - 1))
										}
										disabled={safeCurrentPage === 1}
										className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
									>
										<ArrowLeft size={15} />
										Previous
									</button>

									<div className="flex items-center gap-1">
										{pageRange.map((entry, idx) =>
											entry === "..." ? (
												<span
													key={`ellipsis-${idx}`}
													className="px-2 py-1 text-sm text-gray-400 select-none"
												>
													...
												</span>
											) : (
												<button
													key={entry}
													type="button"
													onClick={() => setCurrentPage(entry)}
													className={`min-w-[34px] h-[34px] rounded-lg px-2 text-xs sm:text-sm font-medium transition-colors ${
														safeCurrentPage === entry
															? "bg-[#F3EEFF] text-[#6D28D9] font-semibold"
															: "text-gray-600 hover:bg-gray-100"
													}`}
												>
													{entry}
												</button>
											),
										)}
									</div>

									<button
										type="button"
										onClick={() =>
											setCurrentPage(
												Math.min(totalPages, safeCurrentPage + 1),
											)
										}
										disabled={safeCurrentPage === totalPages}
										className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
									>
										Next
										<ArrowRight size={15} />
									</button>
								</div>
							</>
						)}
					</div>
				</section>
			</div>

			{/* Modals */}
			{showCreateFolder && (
				<CreateFolderModal
					isOpen={showCreateFolder}
					isSubmitting={isSubmitting}
					onClose={() => setShowCreateFolder(false)}
					onSubmit={handleCreateFolder}
				/>
			)}

			{showUploadModal && (
				<UploadDocumentModal
					isOpen={showUploadModal}
					folders={folders}
					activeFolderId={selectedFolderId}
					onClose={() => setShowUploadModal(false)}
					onCreateFolderClick={() => setShowCreateFolder(true)}
					onUploadFiles={handleUploadFiles}
				/>
			)}

			{renamingDoc && (
				<RenameDocumentModal
					key={renamingDoc._id}
					document={renamingDoc}
					isSubmitting={isSubmitting}
					onClose={() => setRenamingDoc(null)}
					onSubmit={handleRenameDocument}
				/>
			)}

			{deletingDoc && (
				<DeleteDocumentModal
					document={deletingDoc}
					isSubmitting={isSubmitting}
					onClose={() => setDeletingDoc(null)}
					onConfirm={handleDeleteDocument}
				/>
			)}
		</div>
	);
}
