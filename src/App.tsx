import { useEffect } from "react";
import {
	BrowserRouter,
	Routes,
	Route,
	Navigate,
	Outlet,
} from "react-router-dom";
import { getCookie } from "./utils/cookies";
import {
	getTokenExpiryMs,
	hasCompletedOnboarding,
	isTokenExpiringSoon,
	isValidToken,
} from "./utils/auth";
import { refreshAccessToken } from "./api/axios";
import { useAuthStore } from "./store/useAuthStore";

import AuthLayout from "./layouts/AuthLayout";
import DashboardLayout from "./layouts/DashboardLayout";
import { StaffOnboardingLayout } from "./layouts/employees/OnboardingLayout";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import VerifyNotice from "./pages/auth/VerifyNotice";
import Onboarding from "./pages/auth/Onboarding";
import ForgotPassword from "./pages/auth/ForgotPassword";
import Activation from "./pages/auth/Activation";
import { Verification } from "./pages/staff-side/onboarding/verification";
import { Verifying } from "./pages/staff-side/onboarding/verifying";
import ChangePassword from "./pages/staff-side/onboarding/change_password";

import Dashboard from "./pages/dashboard/Dashboard";
import Employees from "./pages/employees/Employees";
import Attendance from "./pages/attendance/Attendance";
import Leave from "./pages/leave/Leave";
import Payroll from "./pages/payroll/Payroll";
import Recruitment from "./pages/recruitment/Recruitment";
import Training from "./pages/training/Training";
import Promotion from "./pages/promotion/Promotion";
import Permission from "./pages/permission/Permission";
import Probation from "./pages/probation/Probation";
import Loans from "./pages/loans/Loans";
import Performance from "./pages/performance/Performance";
import Announcement from "./pages/announcement/Announcement";
import TaskManager from "./pages/task-manager/TaskManager";
import Settings from "./pages/settings/Settings";
import PwaInstallPrompt from "./components/PwaInstallPrompt";
import LandingPage from "./pages/landing/LandingPage";
import Grievances from "./pages/grievance/Grievances";
import Exit from "./pages/exit/Exit";
import Documents from "./pages/documents/Documents";
import Tickets from "./pages/tickets/Tickets";
import Analytics from "./pages/analytics/Analytics";

const RequireAuth = () => {
	const token = getCookie("token");

	if (!isValidToken(token)) {
		return <Navigate to='/login' replace />;
	}

	return <Outlet />;
};

const RequireOrganization = () => {
	const token = getCookie("token");
	const user = useAuthStore((state) => state.user);

	if (!isValidToken(token)) {
		return <Navigate to='/login' replace />;
	}

	if (!hasCompletedOnboarding(user)) {
		return <Navigate to='/onboarding' replace />;
	}

	return <Outlet />;
};

const RequireAdmin = () => {
	const isAdmin = useAuthStore((state) => state.isAdmin);

	if (!isAdmin) {
		return <Navigate to='/dashboard' replace />;
	}

	return <Outlet />;
};

const RedirectIfAuthenticated = () => {
	const token = getCookie("token");
	const user = useAuthStore((state) => state.user);

	if (!isValidToken(token)) {
		return <Outlet />;
	}

	if (hasCompletedOnboarding(user)) {
		return <Navigate to='/dashboard' replace />;
	}

	return <Navigate to='/onboarding' replace />;
};

const SessionKeepAlive = () => {
	const token = useAuthStore((state) => state.token);

	useEffect(() => {
		const handleTokenRefreshed = (event: Event) => {
			const newToken = (event as CustomEvent<string>).detail;
			if (newToken) {
				useAuthStore.setState({ token: newToken });
			}
		};

		window.addEventListener("auth:token-refreshed", handleTokenRefreshed);
		return () =>
			window.removeEventListener("auth:token-refreshed", handleTokenRefreshed);
	}, []);

	useEffect(() => {
		const activeToken = token || getCookie("token");
		if (!isValidToken(activeToken)) return;

		const REFRESH_BUFFER_MS = 2 * 60 * 1000; // Refresh 2 minutes before expiry
		const FALLBACK_INTERVAL_MS = 10 * 60 * 1000; // Check every 10 minutes if no exp claim
		const MAX_TIMER_DELAY_MS = 60 * 60 * 1000; // Cap setTimeout to 1 hour to avoid 32-bit overflow

		let timerId: number | undefined;

		const scheduleNext = () => {
			const currentToken = getCookie("token");
			if (!isValidToken(currentToken)) return;

			const expMs = getTokenExpiryMs(currentToken);
			const rawDelay =
				expMs !== null
					? Math.max(5_000, expMs - Date.now() - REFRESH_BUFFER_MS)
					: FALLBACK_INTERVAL_MS;
			const delay = Math.min(rawDelay, MAX_TIMER_DELAY_MS);

			timerId = window.setTimeout(async () => {
				const latestToken = getCookie("token");
				if (!isValidToken(latestToken)) return;
				if (expMs !== null && !isTokenExpiringSoon(latestToken, REFRESH_BUFFER_MS)) {
					scheduleNext();
					return;
				}
				try {
					await refreshAccessToken();
				} catch {
					// Handled by axios interceptor on actual 401/403
				}
			}, delay);
		};

		const handleVisibilityChange = () => {
			if (document.visibilityState !== "visible") return;
			const currentToken = getCookie("token");
			if (isValidToken(currentToken) && isTokenExpiringSoon(currentToken)) {
				void refreshAccessToken().catch(() => {});
			}
		};

		if (isTokenExpiringSoon(activeToken)) {
			void refreshAccessToken().catch(() => {});
		} else {
			scheduleNext();
		}

		document.addEventListener("visibilitychange", handleVisibilityChange);
		return () => {
			if (timerId !== undefined) window.clearTimeout(timerId);
			document.removeEventListener("visibilitychange", handleVisibilityChange);
		};
	}, [token]);

	return null;
};

const App = () => {
	return (
		<BrowserRouter>
			<SessionKeepAlive />
			<PwaInstallPrompt />
			<Routes>
				<Route element={<AuthLayout />}>
					<Route element={<RedirectIfAuthenticated />}>
						<Route path='/login' element={<Login />} />
						<Route path='/register' element={<Register />} />
					</Route>
					<Route path='/verify-notice' element={<VerifyNotice />} />
					<Route path='/activation' element={<Activation />} />
					<Route
						path='/forgot-password'
						element={<ForgotPassword />}
					/>

					<Route element={<RequireAuth />}>
						<Route path='/onboarding' element={<Onboarding />} />
					</Route>
				</Route>

				<Route path='/' element={<LandingPage />} />

				<Route element={<StaffOnboardingLayout />}>
					<Route path='/employee' element={<Verification />} />
					<Route path='/employee/verified' element={<Verifying />} />
					<Route
						path='/employee/set-password'
						element={<ChangePassword />}
					/>
				</Route>

				<Route element={<RequireOrganization />}>
					<Route element={<DashboardLayout />}>
						<Route path='/dashboard' element={<Dashboard />} />
						<Route path='/employees' element={<Employees />} />
						<Route path='/attendance' element={<Attendance />} />
						<Route path='/leave' element={<Leave />} />
						<Route path='/payroll' element={<Payroll />} />
						<Route path='/recruitment' element={<Recruitment />} />
						<Route path='/training' element={<Training />} />
						<Route path='/task-manager' element={<TaskManager />} />
						<Route path='/settings' element={<Settings />} />
						<Route path='/promotion' element={<Promotion />} />
						<Route path='/permissions' element={<Permission />} />
						<Route path='/probation' element={<Probation />} />
						<Route path='/loans' element={<Loans />} />
						<Route path='/performance' element={<Performance />} />
						<Route path='/grievances' element={<Grievances />} />
						<Route path='/exit' element={<Exit />} />

						<Route
							path='/confirmation'
							element={
								<div className='p-8'>
									Confirmation Page Placeholder
								</div>
							}
						/>

						<Route path='/announcement' element={<Announcement />} />
						<Route path='/announcements' element={<Announcement />} />

						<Route path='/documents' element={<Documents />} />
						<Route path='/tickets' element={<Tickets />} />
						<Route element={<RequireAdmin />}>
							<Route path='/analytics' element={<Analytics />} />
						</Route>
					</Route>
				</Route>

				<Route path='*' element={<Navigate to='/login' replace />} />
			</Routes>
		</BrowserRouter>
	);
};

export default App;
