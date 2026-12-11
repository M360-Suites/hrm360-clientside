import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import {
	LayoutDashboard,
	Users,
	Clock,
	CalendarOff,
	UserPlus,
	GraduationCap,
	TrendingUp,
	BadgeCheck,
	ClipboardCheck,
	LineChart,
	// Wallet,
	// CheckCircle2,
	Megaphone,
	Settings,
	Scale,
	LogOut,
	FileText,
	LifeBuoy,
	Ticket,
	BarChart3,
	CalendarClock,
	ChevronDown,
	Gauge,
	X,
} from "lucide-react";
import { useOrgStore } from "../store/useOrgStore";
import { useAuthStore } from "../store/useAuthStore";

type NavLinkItem = { icon: LucideIcon; label: string; path: string };
type NavGroupItem = { icon: LucideIcon; label: string; children: NavLinkItem[] };
type NavItem = NavLinkItem | NavGroupItem;

const isNavGroup = (item: NavItem): item is NavGroupItem => "children" in item;

const link = (icon: LucideIcon, label: string, path: string): NavLinkItem => ({
	icon,
	label,
	path,
});

const timeAndLeaveGroup: NavGroupItem = {
	icon: CalendarClock,
	label: "Time and Leave",
	children: [
		link(Clock, "Attendance", "/attendance"),
		link(CalendarOff, "Leave", "/leave"),
		link(BadgeCheck, "Permissions", "/permissions"),
	],
};

const trailingItems: NavItem[] = [
	{
		icon: LifeBuoy,
		label: "Support",
		children: [
			link(Scale, "Grievances", "/grievances"),
			link(Ticket, "Tickets", "/tickets"),
		],
	},
	link(Megaphone, "Announcement", "/announcement"),
	link(FileText, "Documents", "/documents"),
];

const adminNavItems: NavItem[] = [
	link(LayoutDashboard, "Dashboard", "/dashboard"),
	{
		icon: Users,
		label: "People",
		children: [
			link(UserPlus, "Recruitment", "/recruitment"),
			link(Users, "Employees", "/employees"),
			link(ClipboardCheck, "Probation", "/probation"),
			link(TrendingUp, "Promotions", "/promotion"),
			link(Clock, "Attendance", "/attendance"),
		],
	},
	{
		...timeAndLeaveGroup,
		children: timeAndLeaveGroup.children.filter(
			(item) => item.path !== "/attendance",
		),
	},
	link(GraduationCap, "Training", "/training"),
	link(LineChart, "Task Manager", "/task-manager"),
	...trailingItems,
	link(BarChart3, "Analytics", "/analytics"),
	link(LogOut, "Exit", "/exit"),
	link(Settings, "Settings", "/settings"),
];

const staffNavItems: NavItem[] = [
	link(LayoutDashboard, "Dashboard", "/dashboard"),
	timeAndLeaveGroup,
	{
		icon: Gauge,
		label: "Performance",
		children: [
			link(GraduationCap, "Training", "/training"),
			link(TrendingUp, "Promotions", "/promotion"),
			link(LineChart, "Task Manager", "/task-manager"),
		],
	},
	link(ClipboardCheck, "Probation", "/probation"),
	...trailingItems,
	link(LogOut, "Exit", "/exit"),
	link(Settings, "Settings", "/settings"),
];

import { getCookie } from "../utils/cookies";
import { isAdminUser, isHrOrAdminUser } from "../utils/auth";

const ORG_COLORS = [
	"bg-orange-500",
	"bg-pink-500",
	"bg-blue-500",
	"bg-emerald-500",
	"bg-purple-500",
	"bg-amber-500",
];

interface SidebarProps {
	isOpen?: boolean;
	onClose?: () => void;
}

const Sidebar = ({ isOpen, onClose }: SidebarProps) => {
	const location = useLocation();
	const { organizations, fetchOrganizations } = useOrgStore();
	const { isAdmin, user } = useAuthStore();
	const canManageHrModules = isAdmin || isHrOrAdminUser(user);

	useEffect(() => {
		fetchOrganizations();
	}, [fetchOrganizations]);

	const activeOrgId = getCookie("orgId");
	const userOrganizations = organizations.filter((org) => {
		const nestedOrg = org.organization || org.org || org;
		const orgId = nestedOrg._id || nestedOrg.id || org._id || org.id;
		return orgId === activeOrgId;
	});

	// Sync admin status from active organization ownership/role for already-logged-in sessions
	useEffect(() => {
		if (isAdmin || !user || userOrganizations.length === 0) return;
		const activeOrg = userOrganizations[0];
		if (isAdminUser(user, { org: activeOrg })) {
			useAuthStore.setState({
				isAdmin: true,
				user: { ...user, isAdmin: true },
			});
		}
	}, [isAdmin, user, userOrganizations]);

	const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

	const canSee = (item: NavLinkItem) => {
		if (item.path === "/probation") return canManageHrModules;
		if (isAdmin) return true;
		return [
			"/dashboard",
			"/attendance",
			"/leave",
			"/announcement",
			"/training",
			"/task-manager",
			"/permissions",
			"/promotion",
			"/grievances",
			"/exit",
			"/tickets",
			"/documents",
			"/settings",
		].includes(item.path);
	};

	const renderLink = (item: NavLinkItem) => {
		const isActive = location.pathname === item.path;
		const Icon = item.icon;
		return (
			<Link
				key={item.path}
				to={item.path}
				onClick={() => {
					if (window.innerWidth < 1024) onClose?.();
				}}
				className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
					isActive
						? "text-white bg-white/15"
						: "text-white/75 hover:bg-white/10 hover:text-white"
				}`}
			>
				<Icon size={18} className={isActive ? "text-white" : "text-white/70"} />
				{item.label}
			</Link>
		);
	};

	return (
		<aside
			className={`
      fixed inset-y-0 left-0 z-50 h-[100dvh] w-[min(18rem,86vw)] bg-[#4A1D96] border-r border-[#3d177d] flex flex-col transition-transform duration-300 ease-in-out lg:static lg:w-64 lg:translate-x-0
      ${isOpen ? "translate-x-0" : "-translate-x-full"}
    `}
		>
			<div className='p-6 flex items-center justify-between'>
				<div className='flex items-center gap-2'>
					<span className='font-bold text-xl text-white tracking-wide'>
						HRM<span className="text-indigo-300">360</span>
					</span>
				</div>
				<button
					onClick={onClose}
					className='lg:hidden p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors'
				>
					<X size={20} />
				</button>
			</div>

			<div className='flex-1 overflow-y-auto px-4 custom-scrollbar custom-scrollbar--dark'>
				<nav className='space-y-1'>
					{(isAdmin ? adminNavItems : staffNavItems)
						.map((item) =>
							isNavGroup(item)
								? {
										...item,
										children: item.children
											.filter(canSee)
											.sort((a, b) => a.label.localeCompare(b.label)),
									}
								: item,
						)
						.filter((item) =>
							isNavGroup(item) ? item.children.length > 0 : canSee(item),
						)
						.map((item) => {
							if (!isNavGroup(item)) return renderLink(item);

							const hasActiveChild = item.children.some(
								(child) => child.path === location.pathname,
							);
							const isOpen =
								openGroups[item.label] ?? hasActiveChild;
							const Icon = item.icon;

							return (
								<div key={item.label}>
									<button
										type='button'
										onClick={() =>
											setOpenGroups((prev) => ({
												...prev,
												[item.label]: !isOpen,
											}))
										}
										aria-expanded={isOpen}
										className={`flex w-full items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-medium transition-colors ${
											hasActiveChild
												? "text-white"
												: "text-white/75 hover:bg-white/10 hover:text-white"
										}`}
									>
										<Icon
											size={18}
											className={
												hasActiveChild ? "text-white" : "text-white/70"
											}
										/>
										<span className='flex-1 text-left'>{item.label}</span>
										<ChevronDown
											size={16}
											className={`transition-transform duration-200 ${
												isOpen ? "rotate-180" : ""
											}`}
										/>
									</button>
									{isOpen && (
										<div className='mt-1 ml-6 space-y-1 border-l border-white/15 pl-2'>
											{item.children.map(renderLink)}
										</div>
									)}
								</div>
							);
						})}
				</nav>
			</div>

			<div className='shrink-0 px-4 pt-3 pb-6'>
				<div className='bg-white/10 rounded-2xl p-4 border border-white/10'>
					<p className='text-xs font-semibold text-white/70 mb-3 uppercase tracking-wider'>
						Organization
					</p>
					<div className='space-y-2'>
						{userOrganizations.map((org, index) => {
							const nestedOrg = org.organization || org.org || org;
							const colorClass =
								ORG_COLORS[index % ORG_COLORS.length];
							const orgId =
								nestedOrg._id || nestedOrg.id || org._id || org.id;
							const orgName =
								nestedOrg.name || org.name || "Organization";

							return (
								<button
									key={orgId}
									className='flex items-center gap-3 w-full p-2 hover:bg-white/10 rounded-lg transition-colors text-left group'
								>
									<div
										className={`w-6 h-6 rounded-md ${colorClass} flex items-center justify-center shrink-0`}
									>
										<div className='w-2.5 h-2.5 bg-white/30 rounded-xs'></div>
									</div>
									<span className='text-sm text-white/90 truncate group-hover:text-white'>
										{orgName}
									</span>
								</button>
							);
						})}
					</div>
				</div>
			</div>
		</aside>
	);
};

export default Sidebar;
