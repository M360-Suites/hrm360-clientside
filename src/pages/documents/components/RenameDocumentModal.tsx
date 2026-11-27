import { useEffect, useState } from "react";
import { FileText, Loader2, XCircle } from "lucide-react";
import type { DocumentItem } from "../../../store/useDocumentStore";
import { formatFileSize } from "../utils";
import { FileTypeIcon } from "./FileTypeIcon";

interface RenameDocumentModalProps {
	document: DocumentItem | null;
	isSubmitting: boolean;
	onClose: () => void;
	onSubmit: (docId: string, newName: string) => Promise<void>;
}

export const RenameDocumentModal = ({
	document,
	isSubmitting,
	onClose,
	onSubmit,
}: RenameDocumentModalProps) => {
	const [name, setName] = useState(document?.name || "");
	const [validationError, setValidationError] = useState("");

	useEffect(() => {
		if (!document) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !isSubmitting) onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [document, isSubmitting, onClose]);

	if (!document) return null;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		const trimmed = name.trim();
		if (!trimmed) {
			setValidationError("Please enter a document name.");
			return;
		}
		setValidationError("");
		await onSubmit(document._id, trimmed);
	};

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
						Rename Document
					</h2>
				</div>

				<div className="mt-6 flex items-center gap-3">
					<FileTypeIcon
						name={document.name}
						mimeType={document.mimeType}
						size="md"
					/>
					<div className="min-w-0 flex-1">
						<p className="text-sm font-medium text-gray-800 truncate">
							{document.name}
						</p>
						{formattedSize && (
							<p className="text-xs text-gray-400 mt-0.5">
								{formattedSize}
							</p>
						)}
					</div>
				</div>

				<form onSubmit={handleSubmit} className="mt-6 space-y-6">
					<div>
						<label
							htmlFor="rename-doc-input"
							className="block text-sm font-medium text-gray-700 mb-2"
						>
							Enter name
						</label>
						<input
							id="rename-doc-input"
							type="text"
							autoFocus
							value={name}
							onChange={(e) => {
								setName(e.target.value);
								if (validationError) setValidationError("");
							}}
							placeholder="E.g Application letters"
							className="h-12 w-full rounded-xl border border-gray-200 bg-white px-4 text-sm text-gray-900 placeholder:text-gray-400 outline-none transition-all focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
						/>
						{validationError && (
							<p className="mt-1.5 text-xs text-rose-600">
								{validationError}
							</p>
						)}
					</div>

					<div className="grid grid-cols-2 gap-3.5 pt-1">
						<button
							type="button"
							onClick={onClose}
							disabled={isSubmitting}
							className="h-11 rounded-xl bg-[#A3A3A3] hover:bg-[#8E8E8E] text-white text-sm font-medium transition-colors disabled:opacity-60"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSubmitting}
							className="h-11 rounded-xl bg-[#3B00CC] hover:bg-[#3100A8] text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
						>
							{isSubmitting && (
								<Loader2 size={15} className="animate-spin" />
							)}
							Save
						</button>
					</div>
				</form>
			</div>
		</div>
	);
};
