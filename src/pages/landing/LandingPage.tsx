import { Navbar } from "./components/Navbar";
import { Hero } from "./components/Hero";
import { Features } from "./components/Features";
import { Steps } from "./components/Steps";
import { Testimonials } from "./components/Testimonials";
import { FAQ } from "./components/FAQ";
import { CTA } from "./components/CTA";
import { Footer } from "./components/Footer";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getCookie } from "../../utils/cookies";
import { hasCompletedOnboarding, isValidToken } from "../../utils/auth";

const LandingPage = () => {
	const navigate = useNavigate();

	useEffect(() => {
		const hasVisited = getCookie("hasVisitedLandingPage");
		const token = getCookie("token");

		if (hasVisited === "true") {
			if (isValidToken(token)) {
				navigate(
					hasCompletedOnboarding() ? "/dashboard" : "/onboarding",
					{ replace: true },
				);
			} else {
				navigate("/login", { replace: true });
			}
		}
	}, [navigate]);

	return (
		<div className="min-h-screen bg-slate-50 font-sans selection:bg-[#4A1D96]/20 selection:text-[#4A1D96]">
			<Navbar />
			<main>
				<Hero />
				<Features />
				<Steps />
				<Testimonials />
				<FAQ />
				<CTA />
			</main>
			<Footer />
		</div>
	);
};

export default LandingPage;
