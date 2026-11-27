import { useEffect, useState } from "react";
import { Loader2, XCircle } from "lucide-react";

interface CreateFolderModalProps {
	isOpen: boolean;
	isSubmitting: boolean;
	onClose: () => void;
	onSubmit: (name: string) => Promise<void>;
}

export const CreateFolderModal = ({
	isOpen,
	isSubmitting,
	onClose,
	onSubmit,
}: CreateFolderModalProps) => {
	const [name, setName] = useState("");
	const [validationError, setValidationError] = useState("");

	useEffect(() => {
		if (!isOpen) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !isSubmitting) onClose();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isOpen, isSubmitting, onClose]);

	if (!isOpen) return null;

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		const trimmed = name.trim();
		if (!trimmed) {
			setValidationError("Please enter a folder name.");
			return;
		}
		setValidationError("");
		await onSubmit(trimmed);
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-white/65 backdrop-blur-[3px] p-4"
			onClick={() => !isSubmitting && onClose()}
		>
			<div
				className="relative w-full max-w-[540px] rounded-2xl border border-gray-100 bg-white p-6 sm:p-8 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.14)] animate-in fade-in zoom-in-95 duration-150"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="flex justify-end mb-2">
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
					<svg
						viewBox="0 0 24 24"
						fill="none"
						className="w-6 h-6 text-[#8B5CF6] shrink-0"
						aria-hidden="true"
					>
						<path
							d="M3 6.5C3 5.11929 4.11929 4 5.5 4H9.17157C9.70201 4 10.2107 4.21071 10.5858 4.58579L12 6H18.5C19.8807 6 21 7.11929 21 8.5V17.5C21 18.8807 19.8807 20 18.5 20H5.5C4.11929 20 3 18.8807 3 17.5V6.5Z"
							fill="currentColor"
						/>
						<path
							d="M10.5 11.5H13.5"
							stroke="white"
							strokeWidth="1.6"
							strokeLinecap="round"
						/>
					</svg>
					<h2 className="text-xl font-semibold text-gray-900">
						Create Folder
					</h2>
				</div>

				<p className="mt-2.5 text-sm text-gray-500 pl-0 sm:pl-8">
					You&apos;re about to create a new document folder
				</p>

				<form onSubmit={handleSubmit} className="mt-7 space-y-6">
					<div>
						<label
							htmlFor="folder-name-input"
							className="block text-sm font-medium text-gray-700 mb-2"
						>
							Enter folder name
						</label>
						<input
							id="folder-name-input"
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

					<button
						type="submit"
						disabled={isSubmitting}
						className="h-12 w-full rounded-xl bg-[#3B00CC] hover:bg-[#3100A8] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
					>
						{isSubmitting && (
							<Loader2 size={16} className="animate-spin" />
						)}
						Create folder
					</button>
				</form>
			</div>
		</div>
	);
};
