import axios from 'axios';
import { format } from 'date-fns';
import { getSchoolName, type SchoolRef } from '../../../types';

export interface ShootClass {
  _id: string;
  className: string;
  schoolId?: SchoolRef | null;
  /** ISO dates of the class's non-cancelled schedules. */
  shootDates?: string[];
}

const publicApi = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

/** Classes + shoot dates (public endpoint, also used by the admin link dialog). */
export const fetchShootClasses = async () =>
  (await publicApi.get<{ data: ShootClass[] }>('/public/customers')).data.data;

export const dayKey = (d: Date) => format(d, 'yyyy-MM-dd');
export const parseDayKey = (key: string) => new Date(`${key}T00:00:00`);

export const classLabel = (c: ShootClass) =>
  getSchoolName(c) ? `${c.className} — ${getSchoolName(c)}` : c.className;
