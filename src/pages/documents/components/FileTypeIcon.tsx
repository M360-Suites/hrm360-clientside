import { FileSpreadsheet, FileText, Image as ImageIcon } from "lucide-react";
import { getFileCategory } from "../utils";

interface FileTypeIconProps {
	name?: string;
	mimeType?: string;
	size?: "sm" | "md";
}

export const FileTypeIcon = ({
	name,
	mimeType,
	size = "md",
}: FileTypeIconProps) => {
	const category = getFileCategory(name, mimeType);
	const boxClass =
		size === "sm"
			? "w-10 h-10 rounded-lg"
			: "w-11 h-11 rounded-xl";

	if (category === "pdf") {
		return (
			<div
				className={`${boxClass} border border-gray-100 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-center justify-center shrink-0`}
			>
				<svg
					viewBox="0 0 36 36"
					fill="none"
					xmlns="http://www.w3.org/2000/svg"
					className="w-7 h-7"
					aria-hidden="true"
				>
					<path
						d="M8 5.5C8 4.11929 9.11929 3 10.5 3H21.25L28 9.75V30.5C28 31.8807 26.8807 33 25.5 33H10.5C9.11929 33 8 31.8807 8 30.5V5.5Z"
						fill="#FFFFFF"
						stroke="#E5E7EB"
						strokeWidth="1.2"
					/>
					<path d="M21 3V9.5C21 9.77614 21.2239 10 21.5 10H28L21 3Z" fill="#F3F4F6" />
					<rect x="4" y="8" width="16" height="7.5" rx="1.5" fill="#DC2626" />
					<text
						x="12"
						y="13.5"
						textAnchor="middle"
						fill="#FFFFFF"
						fontSize="5.2"
						fontWeight="700"
						fontFamily="system-ui, -apple-system, sans-serif"
					>
						PDF
					</text>
					<path
						d="M18.6 18.2C18.1 19.7 17.2 22.1 15.8 24.4C14.7 26.1 13.7 26.9 13.1 26.6C12.6 26.3 13 25.1 14.3 24.1C16 22.8 18.6 22 21 21.8C22.4 21.7 23.6 22 23.8 22.7C24 23.3 23.3 23.9 22.1 23.8C20.5 23.6 19.2 21.8 18.7 19.8C18.4 18.8 18.5 17.8 19 17.6C19.4 17.4 19.7 17.8 19.4 18.7"
						stroke="#DC2626"
						strokeWidth="1.25"
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</svg>
			</div>
		);
	}

	if (category === "doc") {
		return (
			<div
				className={`${boxClass} border border-blue-100 bg-blue-50/70 flex items-center justify-center shrink-0 text-blue-600`}
			>
				<FileText size={20} />
			</div>
		);
	}

	if (category === "sheet") {
		return (
			<div
				className={`${boxClass} border border-emerald-100 bg-emerald-50/70 flex items-center justify-center shrink-0 text-emerald-600`}
			>
				<FileSpreadsheet size={20} />
			</div>
		);
	}

	if (category === "image") {
		return (
			<div
				className={`${boxClass} border border-purple-100 bg-purple-50/70 flex items-center justify-center shrink-0 text-[#6D28D9]`}
			>
				<ImageIcon size={20} />
			</div>
		);
	}

	return (
		<div
			className={`${boxClass} border border-gray-200 bg-gray-50 flex items-center justify-center shrink-0 text-gray-500`}
		>
			<FileText size={20} />
		</div>
	);
};
