import {
	BrowserRouter,
	Routes,
	Route,
	Navigate,
	Outlet,
} from "react-router-dom";
import { getCookie } from "./utils/cookies";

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

const isValidToken = (token: string | null) => {
	if (!token) return false;
	const trimmed = token.trim();
	if (!trimmed || trimmed === "undefined" || trimmed === "null") return false;
	const parts = trimmed.split(".");
	if (parts.length === 3) {
		try {
			const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
			const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
			JSON.parse(atob(padded));
			return true;
		} catch {
			return false;
		}
	}
	return true;
};

const RequireAuth = () => {
	const token = getCookie("token");

	if (!isValidToken(token)) {
		return <Navigate to='/login' replace />;
	}

	return <Outlet />;
};

const RequireOrganization = () => {
	const token = getCookie("token");
	const orgId = getCookie("orgId");
	const isOnboarded = getCookie("isOnboarded") === "true";

	if (!isValidToken(token)) {
		return <Navigate to='/login' replace />;
	}

	if (!orgId || !isOnboarded) {
		return <Navigate to='/onboarding' replace />;
	}

	return <Outlet />;
};

const RedirectIfAuthenticated = () => {
	const token = getCookie("token");
	const orgId = getCookie("orgId");
	const isOnboarded = getCookie("isOnboarded") === "true";

	if (isValidToken(token) && orgId && isOnboarded) {
		return <Navigate to='/dashboard' replace />;
	}

	if (isValidToken(token) && (!orgId || !isOnboarded)) {
		return <Navigate to='/onboarding' replace />;
	}

	return <Outlet />;
};

const App = () => {
	return (
		<BrowserRouter>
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
					</Route>
				</Route>

				<Route path='*' element={<Navigate to='/login' replace />} />
			</Routes>
		</BrowserRouter>
	);
};

export default App;
