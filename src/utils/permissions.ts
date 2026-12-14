import type { User, UserRole } from '../types';

/**
 * Roles allowed to assign / change a schedule's crew (lead + support photographers).
 * Superadmin & Admin for now; the upcoming "Điều phối" (coordinator) role will be added here.
 * Keep in sync with backend/src/utils/permissions.ts.
 */
export const CREW_EDITOR_ROLES: readonly UserRole[] = [0, 1];

export const canEditCrew = (user: Pick<User, 'roles'> | null | undefined): boolean =>
  !!user?.roles?.some((r) => CREW_EDITOR_ROLES.includes(r));

export const CREW_EDITOR_HINT = 'Quản trị viên sẽ phân công ekip';

/**
 * Sale collaborator (even when also Sale): only sees classes they created / are assigned,
 * no income/expense. Admins are never restricted. Keep in sync with backend/src/utils/permissions.ts.
 */
export const isSaleCollaborator = (user: Pick<User, 'roles'> | null | undefined): boolean =>
  !!user?.roles?.includes(4) && !user.roles.some((r) => r === 0 || r === 1);

/**
 * Roles allowed to add / edit / delete equipment & equipment types and record handover,
 * return and status changes. Every logged-in user can view the list (read-only).
 * Keep in sync with backend/src/utils/permissions.ts.
 */
export const EQUIPMENT_MANAGER_ROLES: readonly UserRole[] = [0, 1];

export const canManageEquipment = (user: Pick<User, 'roles'> | null | undefined): boolean =>
  !!user?.roles?.some((r) => EQUIPMENT_MANAGER_ROLES.includes(r));

/**
 * Roles allowed to see the "Báo cáo" nav group (class status, expected / actual revenue).
 * Keep in sync with backend/src/utils/permissions.ts.
 */
export const REPORT_VIEWER_ROLES: readonly UserRole[] = [0, 1];

export const canViewReports = (user: Pick<User, 'roles'> | null | undefined): boolean =>
  !!user?.roles?.some((r) => REPORT_VIEWER_ROLES.includes(r));

/**
 * Kế toán (role 5): the only role that confirms transactions (expense refunded / income received).
 * Keep in sync with backend/src/utils/accountantConfirmation.ts.
 */
export const ACCOUNTANT_ROLE: UserRole = 5;

export const isAccountant = (user: Pick<User, 'roles'> | null | undefined): boolean =>
  !!user?.roles?.includes(ACCOUNTANT_ROLE);

/** Pending income still counts nothing; only the accountant can confirm it. */
export const isPendingIncome = (t: { type: string; accountantConfirmed?: boolean }): boolean =>
  t.type === 'income' && !t.accountantConfirmed;

/**
 * Income confirmed by the accountant is locked for everyone else: amount, date, class, type,
 * category, season and delete (description stays editable). Mirrors the backend 403.
 */
export const isIncomeLockedFor = (
  t: { type: string; accountantConfirmed?: boolean },
  user: Pick<User, 'roles'> | null | undefined,
): boolean => t.type === 'income' && !!t.accountantConfirmed && !isAccountant(user);
