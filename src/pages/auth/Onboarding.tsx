import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, UploadCloud, X } from "lucide-react";
import { useOrgStore } from "../../store/useOrgStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useDocumentStore } from "../../store/useDocumentStore";
import { getCookie, setCookie } from "../../utils/cookies";
import { hasCompletedOnboarding } from "../../utils/auth";

const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024;

const extractUploadedImage = (
	response: unknown,
): { id: string; url?: string } | null => {
	const inspect = (candidate: unknown): { id: string; url?: string } | null => {
		if (!candidate || typeof candidate !== "object") return null;
		if (Array.isArray(candidate)) {
			for (const item of candidate) {
				const found = inspect(item);
				if (found) return found;
			}
			return null;
		}
		const obj = candidate as Record<string, unknown>;
		const rawId = obj._id || obj.id || obj.docId || obj.imageId;
		if (typeof rawId === "string" && rawId.trim()) {
			const rawUrl = obj.url || obj.secure_url || obj.fileUrl;
			return {
				id: rawId.trim(),
				url: typeof rawUrl === "string" ? rawUrl : undefined,
			};
		}
		for (const key of ["data", "images", "image", "docs", "files", "document"]) {
			if (obj[key]) {
				const found = inspect(obj[key]);
				if (found) return found;
			}
		}
		return null;
	};

	return inspect(response);
};

const companySizes = ["1-10", "11-50", "51-200", "200+"];

const structures = [
	"Single location",
	"Multiple locations (has branches)",
	"Remote Team",
	"Remote & office (Hybrid)",
];

const Onboarding = () => {
	const navigate = useNavigate();

	const { user, setUser } = useAuthStore();
	const { completeOnboarding, isLoading, error } = useOrgStore();
	const { uploadImages } = useDocumentStore();

	const [step, setStep] = useState(1);
	const [logoPreview, setLogoPreview] = useState("");
	const [isUploadingLogo, setIsUploadingLogo] = useState(false);
	const [logoError, setLogoError] = useState("");

	const [formData, setFormData] = useState({
		companySize: "1-10",
		structure: "Single location",
		address: "",
		logo: "",
	});

	const resolvedOrgId =
		user?.orgId ||
		user?.organizationId ||
		user?.organization?._id ||
		user?.organization?.id ||
		user?.org?._id ||
		user?.org?.id ||
		getCookie("orgId");

	const updateField = (
		field: keyof typeof formData,
		value: string,
	) => {
		setFormData((prev) => ({
			...prev,
			[field]: value,
		}));
	};

	useEffect(() => {
		if (hasCompletedOnboarding(user)) {
			navigate("/dashboard", { replace: true });
		}
	}, [navigate, user]);

	const handleNext = () => {
		if (step < 3) {
			setStep((prev) => prev + 1);
		}
	};

	const handleBack = () => {
		if (step > 1) {
			setStep((prev) => prev - 1);
		}
	};

	const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		e.target.value = "";
		if (!file) return;

		if (file.size > MAX_LOGO_SIZE_BYTES) {
			setLogoError("Logo file must not exceed 5MB.");
			return;
		}

		setLogoError("");
		const localPreview = URL.createObjectURL(file);
		setLogoPreview(localPreview);
		setIsUploadingLogo(true);

		try {
			const uploaded = await uploadImages([file], {
				orgId: resolvedOrgId ? String(resolvedOrgId) : undefined,
			});
			const parsed = extractUploadedImage(uploaded);

			if (!parsed?.id) {
				throw new Error(
					"Logo uploaded, but no document ID was returned by the server.",
				);
			}

			updateField("logo", parsed.id);
			if (parsed.url) {
				URL.revokeObjectURL(localPreview);
				setLogoPreview(parsed.url);
			}
		} catch (uploadErr: unknown) {
			URL.revokeObjectURL(localPreview);
			setLogoPreview("");
			updateField("logo", "");
			const err = uploadErr as {
				response?: { data?: { message?: string } };
				message?: string;
			};
			setLogoError(
				err?.response?.data?.message ||
					err?.message ||
					"Failed to upload company logo. Please try again.",
			);
		} finally {
			setIsUploadingLogo(false);
		}
	};

	const handleRemoveLogo = () => {
		if (logoPreview.startsWith("blob:")) {
			URL.revokeObjectURL(logoPreview);
		}
		setLogoPreview("");
		setLogoError("");
		updateField("logo", "");
	};

	const handleSubmit = async () => {
		if (!resolvedOrgId) {
			navigate("/login", { replace: true });
			return;
		}

		const payload: Record<string, string> = {
			orgId: String(resolvedOrgId),
			companySize: formData.companySize,
			structure: formData.structure,
			address: formData.address.trim(),
		};

		if (formData.logo.trim()) {
			payload.logo = formData.logo.trim();
		}

		const onboarded = await completeOnboarding(payload);

		if (!onboarded) return;

		const finalOrgId = getCookie("orgId") || resolvedOrgId;

		const updatedUser = {
			...user,
			orgId: finalOrgId,
			isOnboarded: true,
		};

		setCookie("orgId", finalOrgId);
		setCookie("isOnboarded", "true");
		setCookie("user", JSON.stringify(updatedUser));

		setUser(updatedUser);

		navigate("/dashboard", { replace: true });
	};

	return (
		<div className='min-h-screen w-full bg-white flex items-center justify-center px-4 py-10'>
			<div className='w-full max-w-md'>
				{error && (
					<div className='mb-5 p-3 text-sm text-red-500 bg-red-50 rounded-lg border border-red-100'>
						{error}
					</div>
				)}

				{step === 1 && (
					<div>
						<h2 className='text-base font-medium text-gray-900 mb-6'>
							What is your company size?
						</h2>

						<div className='space-y-4'>
							{companySizes.map((size) => (
								<button
									key={size}
									type='button'
									onClick={() => updateField("companySize", size)}
									className={`w-full h-14 px-5 rounded-md border flex items-center gap-3 text-sm transition-all ${
										formData.companySize === size
											? "border-[#7B2FFF] text-[#7B2FFF]"
											: "border-gray-200 text-gray-600 hover:border-gray-300"
									}`}
								>
									<span
										className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
											formData.companySize === size
												? "border-[#7B2FFF]"
												: "border-gray-300"
										}`}
									>
										{formData.companySize === size && (
											<span className='w-1.5 h-1.5 rounded-full bg-[#7B2FFF]' />
										)}
									</span>

									{size}
								</button>
							))}
						</div>
					</div>
				)}

				{step === 2 && (
					<div>
						<h2 className='text-base font-medium text-gray-900 mb-6'>
							What is your company structure?
						</h2>

						<div className='space-y-4'>
							{structures.map((structure) => (
								<button
									key={structure}
									type='button'
									onClick={() => updateField("structure", structure)}
									className={`w-full h-14 px-5 rounded-md border flex items-center gap-3 text-sm transition-all ${
										formData.structure === structure
											? "border-[#7B2FFF] text-[#7B2FFF]"
											: "border-gray-200 text-gray-600 hover:border-gray-300"
									}`}
								>
									<span
										className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
											formData.structure === structure
												? "border-[#7B2FFF]"
												: "border-gray-300"
										}`}
									>
										{formData.structure === structure && (
											<span className='w-1.5 h-1.5 rounded-full bg-[#7B2FFF]' />
										)}
									</span>

									{structure}
								</button>
							))}
						</div>
					</div>
				)}

				{step === 3 && (
					<div>
						<h1 className='text-3xl font-semibold text-gray-900 leading-tight mb-2'>
							Let’s personalize your experience
						</h1>

						<p className='text-sm text-gray-500 mb-10'>
							Set your company logo and address to feel like home.
						</p>

						<div className='space-y-6'>
							<div>
								<label className='block text-sm text-gray-700 mb-2'>
									Enter Company’s address
								</label>

								<input
									type='text'
									value={formData.address}
									onChange={(e) =>
										updateField("address", e.target.value)
									}
									className='w-full h-12 px-4 rounded-md border border-gray-200 focus:outline-hidden focus:border-[#7B2FFF] focus:ring-2 focus:ring-[#7B2FFF]/10'
								/>
							</div>

							<div>
								<label className='block text-sm text-gray-700 mb-2'>
									Upload company’s logo
								</label>

								<div className='h-32 rounded-md bg-gray-100 flex flex-col items-center justify-center text-center'>
									{isUploadingLogo ? (
										<>
											<Loader2
												size={24}
												className='text-[#7B2FFF] animate-spin mb-2'
											/>
											<p className='text-sm text-gray-600'>
												Uploading logo...
											</p>
										</>
									) : (
										<>
											<UploadCloud
												size={26}
												className='text-[#7B2FFF] mb-2'
											/>

											<label className='text-sm text-gray-700 cursor-pointer hover:text-[#7B2FFF] transition-colors'>
												Upload a logo image
												<input
													type='file'
													accept='image/jpeg,image/png,image/webp'
													className='hidden'
													onChange={handleLogoChange}
													disabled={isUploadingLogo}
												/>
											</label>

											<p className='text-xs text-[#7B2FFF] mt-1'>
												Not more than 5mb
											</p>
										</>
									)}
								</div>

								{logoError && (
									<p className='mt-2 text-xs text-red-500'>
										{logoError}
									</p>
								)}

								{logoPreview && (
									<div className='mt-3 inline-flex items-center gap-3 rounded-lg border border-gray-200 p-2 bg-gray-50'>
										<img
											src={logoPreview}
											alt='Company logo preview'
											className='w-14 h-14 rounded-md object-cover border border-gray-200 bg-white'
										/>
										<div className='text-xs'>
											<p className='font-medium text-gray-800'>
												{isUploadingLogo ? "Uploading..." : "Logo uploaded"}
											</p>
											{!isUploadingLogo && (
												<button
													type='button'
													onClick={handleRemoveLogo}
													className='mt-1 inline-flex items-center gap-1 text-red-500 hover:underline'
												>
													<X size={12} />
													Remove
												</button>
											)}
										</div>
									</div>
								)}
							</div>
						</div>
					</div>
				)}

				<div className='flex items-center justify-between mt-10'>
					{step > 1 ? (
						<button
							type='button'
							onClick={handleBack}
							className='px-5 py-3 rounded-md border border-gray-200 text-sm text-gray-600'
						>
							Back
						</button>
					) : (
						<div />
					)}

					{step < 3 ? (
						<button
							type='button'
							onClick={handleNext}
							className='px-6 py-3 rounded-md bg-[#7B2FFF] text-white text-sm font-medium'
						>
							Continue
						</button>
					) : (
						<button
							type='button'
							onClick={handleSubmit}
							disabled={isLoading || isUploadingLogo || !formData.address.trim()}
							className='px-6 py-3 rounded-md bg-[#7B2FFF] text-white text-sm font-medium disabled:opacity-60 flex items-center gap-2'
						>
							{isLoading && (
								<Loader2 size={16} className='animate-spin' />
							)}
							Finish
						</button>
					)}
				</div>
			</div>
		</div>
	);
};

export default Onboarding;
