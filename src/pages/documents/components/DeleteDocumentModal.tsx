import { useEffect } from "react";
import { FileText, Loader2, XCircle } from "lucide-react";
import type { DocumentItem } from "../../../store/useDocumentStore";
import { formatFileSize } from "../utils";
import { FileTypeIcon } from "./FileTypeIcon";

interface DeleteDocumentModalProps {
	document: DocumentItem | null;
	isSubmitting: boolean;
	onClose: () => void;
	onConfirm: (docId: string) => Promise<void>;
}

export const DeleteDocumentModal = ({
	document,
	isSubmitting,
	onClose,
	onConfirm,
}: DeleteDocumentModalProps) => {
	useEffect(() => {
		if (!document) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !isSubmitting) onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [document, isSubmitting, onClose]);

	if (!document) return null;

	const formattedSize = formatFileSize(document.size);

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-white/65 backdrop-blur-[3px] p-4"
			onClick={() => !isSubmitting && onClose()}
		>
			<div
				className="relative w-full max-w-[460px] rounded-2xl border border-gray-100 bg-white p-6 sm:p-8 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.14)] animate-in fade-in zoom-in-95 duration-150"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="flex justify-end mb-1">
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

				<div className="flex items-center gap-2.5">
					<span className="w-5 h-5 rounded-md bg-[#4B00E0] text-white flex items-center justify-center shrink-0">
						<FileText size={12} />
					</span>
					<h2 className="text-xl font-semibold text-gray-900">
						Delete Document?
					</h2>
				</div>

				<div className="mt-7 text-center">
					<p className="text-base font-medium text-gray-900">
						You are about to delete this document.
					</p>
					<p className="mt-1.5 text-sm text-gray-500">
						Are you sure you want to delete this document?
					</p>
				</div>

				<div className="mt-6 flex items-center justify-center gap-3 px-2">
					<FileTypeIcon
						name={document.name}
						mimeType={document.mimeType}
						size="md"
					/>
					<div className="min-w-0 text-left">
						<p className="text-sm font-medium text-gray-800 truncate max-w-[260px]">
							{document.name}
						</p>
						{formattedSize && (
							<p className="text-xs text-gray-400 mt-0.5">
								{formattedSize}
							</p>
						)}
					</div>
				</div>

				<div className="mt-8 grid grid-cols-2 gap-3.5">
					<button
						type="button"
						onClick={onClose}
						disabled={isSubmitting}
						className="h-11 rounded-xl bg-[#A3A3A3] hover:bg-[#8E8E8E] text-white text-sm font-medium transition-colors disabled:opacity-60"
					>
						Cancel
					</button>
					<button
						type="button"
						onClick={() => onConfirm(document._id)}
						disabled={isSubmitting}
						className="h-11 rounded-xl bg-[#C8001A] hover:bg-[#A60015] text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
					>
						{isSubmitting && (
							<Loader2 size={15} className="animate-spin" />
						)}
						Delete
					</button>
				</div>
			</div>
		</div>
	);
};
