import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { seasonService } from '../../services/seasonService';
import type { Season } from '../../types';

interface SeasonsState {
  list: Season[];
  selectedSeasonId: string;
  /** Đã tải danh sách mùa xong (kể cả lỗi) — trước đó selectedSeasonId '' chưa phải "Tất cả mùa". */
  loaded: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: SeasonsState = {
  list: [],
  selectedSeasonId: '',
  loaded: false,
  loading: false,
  error: null,
};

export const fetchSeasons = createAsyncThunk('seasons/fetchAll', () => seasonService.getAll());

const seasonsSlice = createSlice({
  name: 'seasons',
  initialState,
  reducers: {
    setSelectedSeason: (state, action: PayloadAction<string>) => {
      state.selectedSeasonId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchSeasons.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSeasons.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.list = action.payload;
        // Tự động chọn mùa chứa ngày hôm nay nếu chưa chọn gì
        if (!state.selectedSeasonId) {
          const today = new Date();
          const current = action.payload.find(
            (s) => new Date(s.startDate) <= today && today <= new Date(s.endDate),
          );
          if (current) {
            state.selectedSeasonId = current._id;
          }
        }
      })
      .addCase(fetchSeasons.rejected, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.error = action.error.message ?? 'Lỗi tải mùa chụp';
      });
  },
});

export const { setSelectedSeason } = seasonsSlice.actions;
export default seasonsSlice.reducer;
