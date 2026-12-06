import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppSelector } from '../store';

interface Loaded<T> {
  /** Mùa của số liệu ('' = tất cả mùa) */
  season: string;
  data: T | null;
  error: string | null;
}

/**
 * Tải một báo cáo theo mùa đang chọn ở topbar ('' = tất cả mùa). Chờ danh sách mùa tải xong mới gọi
 * (lúc đầu selectedSeasonId '' chỉ vì chưa có mùa, không phải người dùng chọn "Tất cả mùa").
 * Số liệu chỉ trả ra khi đúng mùa đang chọn: đổi mùa → khung xương, không hiện số mùa cũ dưới tên
 * mùa mới. "Thử lại" cùng mùa thì giữ số cũ trong lúc tải. Phản hồi về muộn bị bỏ qua.
 */
export function useSeasonReport<T>(fetcher: (season?: string) => Promise<T>) {
  const {
    list: seasons,
    selectedSeasonId,
    loaded: seasonsLoaded,
  } = useAppSelector((s) => s.seasons);
  const [state, setState] = useState<Loaded<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const reqId = useRef(0);

  const load = useCallback(() => {
    if (!seasonsLoaded) return;
    const id = ++reqId.current;
    const season = selectedSeasonId;
    setLoading(true);
    fetcher(season || undefined)
      .then((data) => {
        if (id === reqId.current) setState({ season, data, error: null });
      })
      .catch((e: { response?: { data?: { message?: string } }; message?: string }) => {
        if (id !== reqId.current) return;
        const error = e.response?.data?.message ?? e.message ?? 'Lỗi không xác định';
        // Cùng mùa: giữ số đã có (bảng hiện lỗi + Thử lại); khác mùa: bỏ số mùa cũ.
        setState((prev) => ({ season, data: prev?.season === season ? prev.data : null, error }));
      })
      .finally(() => {
        if (id === reqId.current) setLoading(false);
      });
  }, [fetcher, selectedSeasonId, seasonsLoaded]);

  useEffect(load, [load]);

  const current = state?.season === selectedSeasonId ? state : null;
  const seasonLabel = seasonsLoaded
    ? (seasons.find((s) => s._id === selectedSeasonId)?.name ?? 'Tất cả mùa')
    : '';
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    // Chưa có số của mùa đang chọn (đang chờ danh sách mùa / đổi mùa) cũng là đang tải
    loading: loading || !current,
    reload: load,
    seasonLabel,
  };
}
