import type { ComponentType } from 'react';
import {
  Banknote,
  Calculator,
  Calendar,
  Camera,
  ChartColumn,
  ClipboardList,
  HandCoins,
  LayoutDashboard,
  ListChecks,
  MessageSquare,
  Package,
  Ruler,
  School,
  Settings,
  Shirt,
  Tags,
  TrendingUp,
  Users,
  UserRoundPlus,
  Wallet,
  Wrench,
} from 'lucide-react';
import type { UserRole } from '../types';
import DashboardPage from '../pages/DashboardPage';
import CustomersPage from '../pages/CustomersPage';
import CustomerDetailPage from '../pages/CustomerDetailPage';
import SchedulesPage from '../pages/SchedulesPage';
import FinancePage from '../pages/FinancePage';
import CategoriesPage from '../pages/CategoriesPage';
import CostumesPage from '../pages/CostumesPage';
import UsersPage from '../pages/UsersPage';
import ExternalPhotographersPage from '../pages/ExternalPhotographersPage';
import CustomerSizePage from '../pages/CustomerSizePage';
import PackagesPage from '../pages/PackagesPage';
import FeedbackPage from '../pages/FeedbackPage';
import SeasonPage from '@/pages/SeasonPage';
import PackageProfitPage from '../pages/PackageProfitPage';
import EquipmentPage from '../pages/EquipmentPage';
import ReportStatusPage from '../pages/reports/ReportStatusPage';
import ReportExpectedRevenuePage from '../pages/reports/ReportExpectedRevenuePage';
import ReportActualRevenuePage from '../pages/reports/ReportActualRevenuePage';
import { REPORT_VIEWER_ROLES } from '../utils/permissions';

export type NavIcon = ComponentType<{ className?: string }>;

export interface NavItem {
  to: string;
  label: string;
  icon?: NavIcon;
  iconClassName?: string;
  allowedRoles?: UserRole[];
  component?: ComponentType;
  index?: boolean;
  hidden?: boolean;
  /** For hidden child routes, sibling child `to` that should appear active in the sidebar. */
  activeNavTo?: string;
  children?: NavItem[];
}

export const navItems: NavItem[] = [
  {
    to: '/',
    label: 'Tổng quan',
    icon: LayoutDashboard,
    iconClassName: 'text-blue-400',
    allowedRoles: [0, 1, 2, 3, 4, 6],
    component: DashboardPage,
    index: true,
  },
  {
    to: '/customers',
    label: 'Khách hàng',
    icon: School,
    iconClassName: 'text-cyan-300',
    allowedRoles: [0, 1, 2, 4],
    children: [
      {
        to: '',
        label: 'Lớp học',
        icon: ClipboardList,
        iconClassName: 'text-slate-300',
        allowedRoles: [0, 1, 2, 4],
        component: CustomersPage,
      },
      {
        to: '/size',
        label: 'Thông tin học sinh',
        icon: Ruler,
        iconClassName: 'text-emerald-300',
        allowedRoles: [0, 1, 2, 4],
        component: CustomerSizePage,
      },
      {
        to: '/:id',
        label: 'Chi tiết khách hàng',
        allowedRoles: [0, 1, 2, 4],
        component: CustomerDetailPage,
        hidden: true,
        activeNavTo: '',
      },
    ],
  },
  {
    to: '/schedules',
    label: 'Lịch chụp',
    icon: Calendar,
    iconClassName: 'text-indigo-300',
    component: SchedulesPage,
  },
  {
    // Mọi vai trò xem được (chỉ đọc); thêm/sửa/giao nhận chỉ Superadmin & Admin (canManageEquipment).
    // Mobile: tab bar dưới cố định 4 tab + "Thêm" → trang này nằm trong menu "Thêm".
    to: '/equipment',
    label: 'Thiết bị',
    icon: Camera,
    iconClassName: 'text-sky-300',
    component: EquipmentPage,
  },
];

export const adminItems: NavItem[] = [
  {
    to: '/manage',
    label: 'Quản lý',
    icon: Wrench,
    iconClassName: 'text-amber-300',
    allowedRoles: [0, 1, 5],
    children: [
      {
        to: '/finance',
        label: 'Tài chính',
        icon: Banknote,
        iconClassName: 'text-green-300',
        allowedRoles: [0, 1, 5],
        component: FinancePage,
      },
      {
        to: '/users',
        label: 'Người dùng',
        icon: Users,
        iconClassName: 'text-blue-300',
        allowedRoles: [0, 1],
        component: UsersPage,
      },
      {
        to: '/external-photographers',
        label: 'Thợ ngoài',
        icon: UserRoundPlus,
        allowedRoles: [0, 1],
        component: ExternalPhotographersPage,
      },
      {
        to: '/feedback',
        label: 'Phản hồi',
        icon: MessageSquare,
        iconClassName: 'text-pink-300',
        allowedRoles: [0, 1],
        component: FeedbackPage,
      },
    ],
  },
  {
    to: '/settings',
    label: 'Cài đặt',
    icon: Settings,
    iconClassName: 'text-slate-300',
    allowedRoles: [0, 1],
    children: [
      {
        to: '/categories',
        label: 'Danh mục',
        icon: Tags,
        iconClassName: 'text-violet-300',
        allowedRoles: [0, 1],
        component: CategoriesPage,
      },
      {
        to: '/costumes',
        label: 'Trang phục',
        icon: Shirt,
        iconClassName: 'text-fuchsia-300',
        allowedRoles: [0, 1],
        component: CostumesPage,
      },
      {
        to: '/packages',
        label: 'Gói chụp',
        icon: Package,
        iconClassName: 'text-orange-300',
        allowedRoles: [0, 1, 2, 4],
        component: PackagesPage,
      },
    ],
  },
  {
    to: '/tools',
    label: 'Công cụ',
    icon: Calculator,
    iconClassName: 'text-emerald-300',
    allowedRoles: [0, 1],
    children: [
      {
        to: '/package-profit',
        label: 'Tính lãi gói',
        icon: HandCoins,
        iconClassName: 'text-emerald-300',
        allowedRoles: [0, 1],
        component: PackageProfitPage,
      },
    ],
  },
  {
    // Số liệu theo mùa đang chọn ở topbar; backend cũng chặn 403 ngoài REPORT_VIEWER_ROLES.
    to: '/reports',
    label: 'Báo cáo',
    icon: ChartColumn,
    iconClassName: 'text-sky-300',
    allowedRoles: [...REPORT_VIEWER_ROLES],
    children: [
      {
        to: '/status',
        label: 'Hiện trạng',
        icon: ListChecks,
        iconClassName: 'text-slate-300',
        allowedRoles: [...REPORT_VIEWER_ROLES],
        component: ReportStatusPage,
      },
      {
        to: '/expected-revenue',
        label: 'Doanh thu dự kiến',
        icon: TrendingUp,
        iconClassName: 'text-sky-300',
        allowedRoles: [...REPORT_VIEWER_ROLES],
        component: ReportExpectedRevenuePage,
      },
      {
        to: '/actual-revenue',
        label: 'Doanh thu thực tế',
        icon: Wallet,
        iconClassName: 'text-emerald-300',
        allowedRoles: [...REPORT_VIEWER_ROLES],
        component: ReportActualRevenuePage,
      },
    ],
  },
  {
    to: '/special',
    label: 'Đặc biệt',
    icon: ClipboardList,
    iconClassName: 'text-slate-300',
    allowedRoles: [0],
    children: [
      {
        to: '/seasons',
        label: 'Mùa chụp',
        icon: Calendar,
        iconClassName: 'text-indigo-300',
        allowedRoles: [0],
        component: SeasonPage, // TODO: create season management page
      },
    ],
  },
];
