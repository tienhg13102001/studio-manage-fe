import { useCallback, useEffect, useMemo, useState } from 'react';
import { sizeChangeService, type SizeChangeRequest } from '../services/sizeChangeService';

export interface StudentSizeChanges {
  student: SizeChangeRequest['student'];
  items: SizeChangeRequest[];
}

/**
 * Yêu cầu đổi size của 1 lớp (gửi qua link `/doi-size/:customer`), dùng chung cho tab "Đổi size",
 * nhãn trên danh sách học sinh và form sửa học sinh.
 */
export const useSizeChanges = (customerId: string | undefined, refreshKey?: unknown) => {
  const [requests, setRequests] = useState<SizeChangeRequest[]>([]);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    if (!customerId) return Promise.resolve();
    setError(false);
    return sizeChangeService
      .getForCustomer(customerId)
      .then((d) => {
        setRequests(d.requests);
        setLocked(d.locked);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [customerId]);

  useEffect(() => {
    setRequests([]);
    if (!customerId) return;
    setLoading(true);
    load();
  }, [customerId, load, refreshKey]);

  // Học sinh gửi trong lúc nhân viên đang mở trang → quay lại tab là thấy ngay
  useEffect(() => {
    if (!customerId) return;
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [customerId, load]);

  // 1 học sinh đổi nhiều món → gộp theo học sinh (requests đã sắp theo tên)
  const byStudent = useMemo(() => {
    const groups = new Map<string, StudentSizeChanges>();
    for (const r of requests) {
      const g = groups.get(r.student._id);
      if (g) g.items.push(r);
      else groups.set(r.student._id, { student: r.student, items: [r] });
    }
    return groups;
  }, [requests]);

  return { requests, setRequests, locked, setLocked, loading, error, load, byStudent };
};

export type SizeChangesState = ReturnType<typeof useSizeChanges>;
