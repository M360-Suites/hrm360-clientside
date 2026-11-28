import { useEffect, useRef, useState } from "react";
import {
	ImagePlus,
	Link2,
	Loader2,
	Ticket,
	XCircle,
} from "lucide-react";
import type {
	CreateTicketPayload,
	TicketDepartment,
	TicketPriority,
} from "../../../store/useTicketStore";
import { useDocumentStore } from "../../../store/useDocumentStore";
import { TICKET_PRIORITIES, getPriorityDotClass } from "../utils";

interface CreateTicketModalProps {
	departments: TicketDepartment[];
	isSubmitting: boolean;
	onClose: () => void;
	onSubmit: (payload: CreateTicketPayload) => Promise<void>;
}

export const CreateTicketModal = ({
	departments,
	isSubmitting,
	onClose,
	onSubmit,
}: CreateTicketModalProps) => {
	const fileInputRef = useRef<HTMLInputElement>(null);
	const { uploadImages } = useDocumentStore();

	const [subject, setSubject] = useState("");
	const [deptId, setDeptId] = useState(departments[0]?.id || "");
	const [useCustomDept, setUseCustomDept] = useState(departments.length === 0);
	const [priority, setPriority] = useState<TicketPriority>("Low");
	const [description, setDescription] = useState("");
	const [media, setMedia] = useState("");
	const [isUploadingImage, setIsUploadingImage] = useState(false);
	const [validationError, setValidationError] = useState("");

	useEffect(() => {
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !isSubmitting && !isUploadingImage) {
				onClose();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isSubmitting, isUploadingImage, onClose]);

	const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || []);
		e.target.value = "";
		if (!files.length) return;

		setIsUploadingImage(true);
		setValidationError("");
		try {
			const res = await uploadImages(files);

			const extractMediaValue = (candidate: unknown): string => {
				if (!candidate) return "";
				if (typeof candidate === "string") return candidate.trim();
				if (Array.isArray(candidate)) {
					for (const item of candidate) {
						const found = extractMediaValue(item);
						if (found) return found;
					}
					return "";
				}
				if (typeof candidate === "object") {
					const obj = candidate as Record<string, unknown>;
					const direct =
						obj.url || obj.secure_url || obj.fileUrl || obj._id || obj.id;
					if (typeof direct === "string" && direct.trim()) {
						return direct.trim();
					}
					for (const key of ["data", "images", "image", "docs", "files", "urls"]) {
						if (obj[key]) {
							const found = extractMediaValue(obj[key]);
							if (found) return found;
						}
					}
				}
				return "";
			};

			const resolvedMedia = extractMediaValue(res);

			if (resolvedMedia) {
				setMedia(resolvedMedia);
			} else {
				setValidationError(
					"Image uploaded, but no URL or ID was returned. You can paste one manually.",
				);
			}
		} catch (err: unknown) {
			const msg =
				err instanceof Error
					? err.message
					: "Could not upload image. You can paste a media URL instead.";
			setValidationError(msg);
		} finally {
			setIsUploadingImage(false);
		}
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		if (!subject.trim()) {
			setValidationError("Please enter a ticket subject.");
			return;
		}
		if (!deptId.trim()) {
			setValidationError("Please select or enter a department ID.");
			return;
		}
		if (!description.trim()) {
			setValidationError("Please describe the issue or request.");
			return;
		}

		setValidationError("");
		await onSubmit({
			subject: subject.trim(),
			deptId: deptId.trim(),
			priority,
			description: description.trim(),
			media: media.trim() || undefined,
		});
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 backdrop-blur-[3px] p-4"
			onClick={() => !isSubmitting && !isUploadingImage && onClose()}
		>
			<div
				className="relative w-full max-w-[560px] max-h-[90dvh] overflow-y-auto rounded-2xl border border-gray-100 bg-white p-6 sm:p-7 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.18)] animate-in fade-in zoom-in-95 duration-150"
				onClick={(e) => e.stopPropagation()}
			>
				<div className="flex items-start justify-between gap-3">
					<div className="flex items-center gap-3">
						<div className="w-10 h-10 rounded-xl bg-[#F3EEFF] text-[#4A1D96] flex items-center justify-center shrink-0">
							<Ticket size={20} />
						</div>
						<div>
							<h2 className="text-lg font-semibold text-gray-900">
								Create Support Ticket
							</h2>
							<p className="text-xs text-gray-500 mt-0.5">
								Submit an issue or request to the relevant department
							</p>
						</div>
					</div>
					<button
						type="button"
						onClick={onClose}
						disabled={isSubmitting || isUploadingImage}
						className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EEFF] px-3 py-1 text-xs font-medium text-[#6D28D9] hover:bg-[#E9DFFF] transition-colors disabled:opacity-50"
					>
						Close
						<XCircle size={13} />
					</button>
				</div>

				<form onSubmit={handleSubmit} className="mt-6 space-y-4">
					{validationError && (
						<div className="rounded-xl border border-rose-100 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-600">
							{validationError}
						</div>
					)}

					<div>
						<label
							htmlFor="ticket-subject"
							className="block text-xs font-semibold text-gray-700 mb-1.5"
						>
							Subject <span className="text-rose-500">*</span>
						</label>
						<input
							id="ticket-subject"
							type="text"
							autoFocus
							value={subject}
							onChange={(e) => setSubject(e.target.value)}
							placeholder="e.g. Laptop VPN access not working"
							className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
						/>
					</div>

					{/* Department */}
					<div>
						<div className="flex items-center justify-between mb-1.5">
							<label
								htmlFor="ticket-dept"
								className="block text-xs font-semibold text-gray-700"
							>
								Department <span className="text-rose-500">*</span>
							</label>
							{departments.length > 0 && (
								<button
									type="button"
									onClick={() => {
										setUseCustomDept((prev) => !prev);
										if (useCustomDept && departments[0]) {
											setDeptId(departments[0].id);
										}
									}}
									className="text-[11px] font-medium text-[#6D28D9] hover:underline"
								>
									{useCustomDept ? "Choose from list" : "Enter ID manually"}
								</button>
							)}
						</div>

						{!useCustomDept && departments.length > 0 ? (
							<select
								id="ticket-dept"
								value={deptId}
								onChange={(e) => setDeptId(e.target.value)}
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							>
								<option value="">Select department</option>
								{departments.map((dept) => (
									<option key={dept.id} value={dept.id}>
										{dept.name}
									</option>
								))}
							</select>
						) : (
							<input
								id="ticket-dept"
								type="text"
								value={deptId}
								onChange={(e) => setDeptId(e.target.value)}
								placeholder="Enter department ID"
								className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
							/>
						)}
					</div>

					{/* Priority Segmented Pills */}
					<div>
						<span className="block text-xs font-semibold text-gray-700 mb-1.5">
							Priority
						</span>
						<div className="grid grid-cols-4 gap-2">
							{TICKET_PRIORITIES.map((level) => {
								const active = priority === level;
								return (
									<button
										key={level}
										type="button"
										onClick={() => setPriority(level)}
										className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
											active
												? "border-[#5B21B6] bg-[#F3EEFF] text-[#4A1D96] shadow-xs"
												: "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
										}`}
									>
										<span
											className={`w-2 h-2 rounded-full ${getPriorityDotClass(level)}`}
										/>
										{level}
									</button>
								);
							})}
						</div>
					</div>

					{/* Description */}
					<div>
						<label
							htmlFor="ticket-description"
							className="block text-xs font-semibold text-gray-700 mb-1.5"
						>
							Description <span className="text-rose-500">*</span>
						</label>
						<textarea
							id="ticket-description"
							rows={4}
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							placeholder="Provide context, steps to reproduce, or details the team needs to resolve this quickly..."
							className="w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 outline-none resize-none focus:border-[#5B21B6] focus:ring-2 focus:ring-[#5B21B6]/10"
						/>
					</div>

					{/* Optional Media URL / Image Upload */}
					<div>
						<label
							htmlFor="ticket-media"
							className="block text-xs font-semibold text-gray-700 mb-1.5"
						>
							Attachment / Media URL{" "}
							<span className="font-normal text-gray-400">(optional)</span>
						</label>
						<div className="flex items-center gap-2">
							<div className="flex-1 flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 h-11 focus-within:border-[#5B21B6] focus-within:ring-2 focus-within:ring-[#5B21B6]/10">
								<Link2 size={15} className="text-gray-400 shrink-0" />
								<input
									id="ticket-media"
									type="text"
									value={media}
									onChange={(e) => setMedia(e.target.value)}
									placeholder="https://... or upload an image"
									className="w-full bg-transparent text-sm text-gray-900 placeholder:text-gray-400 outline-none"
								/>
							</div>
							<input
								ref={fileInputRef}
								type="file"
								accept="image/*"
								multiple
								onChange={handleImagePick}
								className="hidden"
							/>
							<button
								type="button"
								onClick={() => fileInputRef.current?.click()}
								disabled={isUploadingImage || isSubmitting}
								title="Upload screenshot"
								className="h-11 px-3.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-[#F3EEFF] hover:border-[#DDD1FF] text-gray-600 hover:text-[#4A1D96] text-xs font-medium inline-flex items-center gap-1.5 transition-colors shrink-0 disabled:opacity-50"
							>
								{isUploadingImage ? (
									<Loader2 size={15} className="animate-spin" />
								) : (
									<ImagePlus size={15} />
								)}
								<span className="hidden sm:inline">Upload</span>
							</button>
						</div>
					</div>

					<div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
						<button
							type="button"
							onClick={onClose}
							disabled={isSubmitting || isUploadingImage}
							className="h-11 px-5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-sm font-medium text-gray-700 transition-colors disabled:opacity-50"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSubmitting || isUploadingImage}
							className="h-11 px-6 rounded-xl bg-[#4A1D96] hover:bg-[#3d177d] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60"
						>
							{isSubmitting && <Loader2 size={15} className="animate-spin" />}
							Create Ticket
						</button>
					</div>
				</form>
			</div>
		</div>
	);
};
