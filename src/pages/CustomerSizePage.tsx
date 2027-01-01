import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { toast } from 'react-toastify';
import ExcelJS from 'exceljs';
import { classShootOption, formatDate } from '../utils/format';
import {
  AlertTriangle,
  Box,
  Calendar,
  ClipboardCheck,
  Download,
  Gift,
  GraduationCap,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Ruler,
  School,
  Search,
  Shirt,
  StickyNote,
  Trash2,
  Upload,
  UserPlus,
  Weight,
} from 'lucide-react';
import { customerService } from '../services/customerService';
import { studentService } from '../services/studentService';
import { scheduleService } from '../services/scheduleService';
import { useAppSelector } from '../store';
import { CUSTOMER_STATUS_ORDER, getSchoolName } from '../types';
import type { Customer, ScheduleResponse, Student, StudentResponse } from '../types';
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  DataTable,
  FormField,
  Input,
  Label,
  Modal,
  PageHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TableSkeleton,
  Textarea,
  Combobox,
  RowActions,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui';
import type { Column } from '@/components/ui';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import SizeChangePanel from '../components/organisms/SizeChangePanel';
import { useSizeChanges } from '../hooks/useSizeChanges';

export const BOOKED_STATUSES = CUSTOMER_STATUS_ORDER.slice(
  CUSTOMER_STATUS_ORDER.indexOf('deposited'),
).join(',');

type StudentForm = Omit<Student, '_id' | 'createdAt' | 'customer'>;

const GENDER_LABEL: Record<string, string> = { male: 'Nam', female: 'Nữ' };
const GENDER_FROM_LABEL: Record<string, string> = {
  nam: 'male',
  nữ: 'female',
  male: 'male',
  female: 'female',
};

const normalizeName = (name: string) => name.toLowerCase().trim().replace(/\s+/g, ' ');

const foldDiacritics = (text: string) =>
  normalizeName(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

/** Thiếu số đo hoặc chưa chọn trang phục → chưa đủ để gửi đồ. */
const isIncomplete = (s: StudentResponse) =>
  s.height == null || s.weight == null || !s.costumes?.length;

type StudentFilter = 'all' | 'dup' | 'incomplete';

const getInitials = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

interface ImportRow {
  name: string;
  gender: 'male' | 'female';
  height?: number;
  weight?: number;
  notes?: string;
  error?: string;
  warning?: string;
}

interface CustomerSizePageProps {
  /** Nhúng trong Chi tiết lớp (tab "Học sinh"): cố định lớp, ẩn đầu trang và ô chọn lớp. */
  customer?: Customer;
}

const CustomerSizePage = ({ customer: fixedCustomer }: CustomerSizePageProps = {}) => {
  const embedded = !!fixedCustomer;
  const { selectedSeasonId } = useAppSelector((s) => s.seasons);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(fixedCustomer ?? null);
  const [students, setStudents] = useState<StudentResponse[]>([]);
  const [schedules, setSchedules] = useState<ScheduleResponse | null>();
  const [totalMale, setTotalMale] = useState(0);
  const [totalFemale, setTotalFemale] = useState(0);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<'students' | 'sizes'>('students');
  const [copied, setCopied] = useState(false);
  const [copiedInfo, setCopiedInfo] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentResponse | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  /** Học sinh đang chọn để xoá hàng loạt (giữ nguyên khi đổi bộ lọc / tìm kiếm). */
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([]);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [filter, setFilter] = useState<StudentFilter>('all');
  /** Bấm "Lưu & thêm tiếp": giữ form mở để nhập học sinh kế tiếp. */
  const addAnotherRef = useRef(false);
  const [search, setSearch] = useState('');
  const importFileRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    setValue,
    formState: { isSubmitting, errors },
  } = useForm<StudentForm>();

  const formGender = watch('gender');
  const scheduleCostumes = useMemo(() => schedules?.costumes ?? [], [schedules]);
  const visibleCostumes = useMemo(
    () => scheduleCostumes.filter((c) => c.gender === formGender || c.gender === 'unisex'),
    [scheduleCostumes, formGender],
  );

  const prevGenderRef = useRef<string | null>(null);
  useEffect(() => {
    if (!modalOpen) {
      prevGenderRef.current = null;
      return;
    }
    if (prevGenderRef.current === null) {
      prevGenderRef.current = formGender;
      return;
    }
    if (prevGenderRef.current !== formGender) {
      prevGenderRef.current = formGender;
      setValue(
        'costumes',
        scheduleCostumes
          .filter((c) => c.gender === formGender || c.gender === 'unisex')
          .map((c) => c._id),
      );
    }
  }, [formGender, modalOpen, scheduleCostumes, setValue]);

  // Chỉ đồng bộ khi đổi sang lớp khác, để lớp cha tải lại không làm mất ô tìm kiếm.
  const fixedId = fixedCustomer?._id;
  useEffect(() => {
    if (fixedCustomer) setSelectedCustomer(fixedCustomer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixedId]);

  useEffect(() => {
    if (embedded) return;
    // Lấy các lớp từ "Đã cọc" trở đi và các lớp đã có lịch chụp (chưa huỷ)
    const params: Record<string, string | number> = {
      limit: 200,
      status: BOOKED_STATUSES,
      includeScheduled: 'true',
      includeScheduleDate: 'true',
      sort: 'nearestShoot',
    };
    if (selectedSeasonId) params.season = selectedSeasonId;
    customerService
      .getAll(params)
      .then((r) => setCustomers(r.data))
      .catch(() => toast.error('Không tải được danh sách lớp. Tải lại trang để thử lại.'));
    setSelectedCustomer(null);
  }, [selectedSeasonId, embedded]);

  useEffect(() => {
    setFilter('all');
    setTab('students');
    setSearch('');
    setSelectedIds(new Set());
    setConfirmBulk(false);
  }, [selectedCustomer]);

  useEffect(() => {
    setStudentsError(false);
    if (!selectedCustomer) {
      setStudents([]);
      setTotalMale(0);
      setTotalFemale(0);
      return;
    }
    setLoadingStudents(true);
    studentService
      .getAll({ customer: selectedCustomer._id })
      .then((r) => {
        setStudents(r.data);
        setTotalMale(r.totalMale ?? 0);
        setTotalFemale(r.totalFemale ?? 0);
      })
      .catch(() => setStudentsError(true))
      .finally(() => setLoadingStudents(false));
    scheduleService
      .getByCustomer(selectedCustomer._id)
      .then((r) => setSchedules(r))
      .catch(() => setSchedules(null));
  }, [selectedCustomer, reloadKey]);

  const noSchedule = selectedCustomer ? !schedules : false;
  const disabledAll = !selectedCustomer || noSchedule;

  const duplicateNorms = useMemo(() => {
    const count = new Map<string, number>();
    students.forEach((s) => {
      const norm = normalizeName(s.name);
      count.set(norm, (count.get(norm) ?? 0) + 1);
    });
    return new Set([...count.entries()].filter(([, n]) => n > 1).map(([k]) => k));
  }, [students]);

  const incompleteCount = students.filter(isIncomplete).length;
  useEffect(() => {
    if (filter === 'dup' && duplicateNorms.size === 0) setFilter('all');
    if (filter === 'incomplete' && incompleteCount === 0) setFilter('all');
  }, [duplicateNorms, incompleteCount, filter]);

  const sizeChanges = useSizeChanges(
    selectedCustomer && !noSchedule ? selectedCustomer._id : undefined,
    students,
  );

  const duplicateCount = students.filter((s) => duplicateNorms.has(normalizeName(s.name))).length;
  const fillPercent =
    selectedCustomer && selectedCustomer.total > 0
      ? Math.min(100, (students.length / selectedCustomer.total) * 100)
      : 0;

  const publicUrl = selectedCustomer
    ? `${window.location.origin}/form/${selectedCustomer._id}`
    : '';

  const handleCopy = () => {
    if (!selectedCustomer) return;
    if (!publicUrl) return;
    navigator.clipboard.writeText(publicUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleCopyInfo = async () => {
    if (!selectedCustomer) return;
    const schedule = await scheduleService.getByCustomer(selectedCustomer._id);

    if (!schedule) {
      toast.error('Vui lòng tạo lịch chụp cho lớp này trước khi lấy thông tin gửi đồ.');
      return;
    }
    if (totalMale + totalFemale < selectedCustomer.total) {
      toast.warn(
        'Sĩ số nam/nữ hiện tại nhỏ hơn sĩ số đã đăng ký. Vui lòng cập nhật đầy đủ thông tin học sinh trước khi lấy thông tin gửi đồ.',
      );
    }

    let costumeLines = '';
    if (schedule?.costumes && schedule.costumes.length > 0) {
      const counts = new Map<string, number>();
      students.forEach((s) => {
        s.costumes?.forEach((c) => {
          counts.set(c._id, (counts.get(c._id) ?? 0) + 1);
        });
      });
      costumeLines = schedule.costumes
        .map((c) => `- ${counts.get(c._id) ?? 0} bộ ${c.name}`)
        .join('\n');
    }

    const info = `
Ngày chụp: ${schedule ? formatDate(schedule.shootDate) : 'N/A'}
Lớp: ${selectedCustomer?.className}
Trường: ${getSchoolName(selectedCustomer) || 'N/A'}
Sĩ số nam: ${totalMale}
Sĩ số nữ: ${totalFemale}
Người nhận đồ: ${selectedCustomer?.contactName}
SĐT: ${selectedCustomer?.contactPhone || '-'}
Địa chỉ: ${selectedCustomer?.contactAddress || '-'}

Thông tin số lượng đồ
${costumeLines || `- ${totalMale} bộ nam\n- ${totalFemale} bộ nữ`}
- ${totalMale + totalFemale} giấy màu
- ${totalMale + totalFemale} chong chóng
`;
    navigator.clipboard.writeText(info).then(() => {
      setCopiedInfo(true);
      setTimeout(() => setCopiedInfo(false), 2000);
    });
  };

  const handleExportExcel = async () => {
    if (!selectedCustomer || students.length === 0) return;

    const className = `${selectedCustomer.className}${getSchoolName(selectedCustomer) ? ' - ' + getSchoolName(selectedCustomer) : ''}`;

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Học sinh');
    ws.columns = [
      { width: 6 },
      { width: 26 },
      { width: 12 },
      { width: 16 },
      { width: 15 },
      { width: 32 },
      { width: 32 },
    ];

    ws.addRow([`Lớp: ${className}`]);
    ws.getRow(1).font = { bold: true, size: 13 };

    ws.addRow([
      `Sĩ số: ${students.length} học sinh đã điền / ${selectedCustomer.total} học sinh đăng ký`,
    ]);
    ws.getRow(2).font = { italic: true, size: 11 };

    ws.addRow([]);

    const headerRow = ws.addRow([
      'STT',
      'Họ tên',
      'Giới tính',
      'Chiều cao (cm)',
      'Cân nặng (kg)',
      'Trang phục',
      'Ghi chú',
    ]);
    headerRow.font = { bold: true };
    headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
    headerRow.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    const border: Partial<ExcelJS.Borders> = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    };
    students.forEach((s, i) => {
      const row = ws.addRow([
        i + 1,
        s.name,
        GENDER_LABEL[s.gender],
        s.height ?? '',
        s.weight ?? '',
        s.costumes?.map((c) => c.name).join(', ') ?? '',
        s.notes ?? '',
      ]);
      row.eachCell({ includeEmpty: true }, (cell, colNum) => {
        cell.border = border;
        if (colNum === 1 || colNum === 3 || colNum === 4 || colNum === 5)
          cell.alignment = { horizontal: 'center' };
      });
    });

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bảng Size - ${className}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const blankStudent = (): StudentForm => ({
    name: '',
    gender: 'male',
    height: undefined,
    weight: undefined,
    notes: '',
    costumes: scheduleCostumes
      .filter((c) => c.gender === 'male' || c.gender === 'unisex')
      .map((c) => c._id),
  });

  const openCreate = () => {
    setEditing(null);
    reset({
      name: '',
      gender: 'male',
      height: undefined,
      weight: undefined,
      notes: '',
      costumes: scheduleCostumes
        .filter((c) => c.gender === 'male' || c.gender === 'unisex')
        .map((c) => c._id),
    });
    setModalOpen(true);
  };

  const openEdit = (s: StudentResponse) => {
    setEditing(s);
    reset({
      name: s.name,
      gender: s.gender,
      height: s.height,
      weight: s.weight,
      notes: s.notes,
      costumes: s.costumes?.map((c) => c._id) ?? [],
    });
    setModalOpen(true);
  };

  const onSubmit = async (data: StudentForm) => {
    try {
      if (editing) {
        const updated = await studentService.update(editing._id, data);
        setStudents((prev) => prev.map((s) => (s._id === updated._id ? updated : s)));
        if (editing.gender !== updated.gender) {
          if (editing.gender === 'male') setTotalMale((v) => Math.max(0, v - 1));
          else if (editing.gender === 'female') setTotalFemale((v) => Math.max(0, v - 1));
          if (updated.gender === 'male') setTotalMale((v) => v + 1);
          else if (updated.gender === 'female') setTotalFemale((v) => v + 1);
        }
        toast.success('Cập nhật học sinh thành công!');
      } else {
        const created = await studentService.create({ ...data, customer: selectedCustomer!._id });
        setStudents((prev) => [...prev, created]);
        if (created.gender === 'male') setTotalMale((v) => v + 1);
        else if (created.gender === 'female') setTotalFemale((v) => v + 1);
        toast.success(`Đã thêm ${created.name}`);
        if (addAnotherRef.current) {
          // Giữ form mở, xoá trắng để nhập học sinh kế tiếp
          addAnotherRef.current = false;
          reset(blankStudent());
          window.setTimeout(() => document.getElementById('stuName')?.focus(), 0);
          return;
        }
      }
      setModalOpen(false);
    } catch {
      addAnotherRef.current = false;
      toast.error('Không lưu được học sinh. Kiểm tra kết nối mạng rồi bấm Lưu lại.');
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const buffer = await file.arrayBuffer();
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buffer);
      const ws = wb.worksheets[0];
      if (!ws) {
        toast.error('Không đọc được file Excel.');
        return;
      }

      let headerRowNum = -1;
      ws.eachRow((row, rowNum) => {
        if (headerRowNum !== -1) return;
        const c1 = String(row.getCell(1).value ?? '')
          .trim()
          .toLowerCase();
        const c2 = String(row.getCell(2).value ?? '')
          .trim()
          .toLowerCase();
        if (c1 === 'stt' || c2 === 'họ tên' || c2 === 'ho ten') {
          headerRowNum = rowNum;
        }
      });

      const rows: ImportRow[] = [];
      ws.eachRow((row, rowNum) => {
        if (rowNum <= headerRowNum) return;

        const name = String(row.getCell(2).value ?? '').trim();
        if (!name) return;

        const genderRaw = String(row.getCell(3).value ?? '')
          .trim()
          .toLowerCase();
        const gender = (GENDER_FROM_LABEL[genderRaw] ?? 'male') as 'male' | 'female';

        const rawHeight = row.getCell(4).value;
        const rawWeight = row.getCell(5).value;
        const height = rawHeight !== null && rawHeight !== '' ? Number(rawHeight) : undefined;
        const weight = rawWeight !== null && rawWeight !== '' ? Number(rawWeight) : undefined;
        const notes = row.getCell(6).value ? String(row.getCell(6).value).trim() : undefined;

        const parsedHeight =
          height !== undefined && !isNaN(height) && height > 0 ? height : undefined;
        const parsedWeight =
          weight !== undefined && !isNaN(weight) && weight > 0 ? weight : undefined;

        const missing = [!parsedHeight && 'chiều cao', !parsedWeight && 'cân nặng']
          .filter(Boolean)
          .join(', ');

        rows.push({
          name,
          gender,
          height: parsedHeight,
          weight: parsedWeight,
          notes,
          error: missing ? `Thiếu ${missing}` : undefined,
        });
      });

      if (rows.length === 0) {
        toast.error('Không tìm thấy dữ liệu học sinh trong file.');
        return;
      }

      const existingByNorm = new Map(students.map((s) => [normalizeName(s.name), s.name]));
      const seenInFile = new Map<string, number>();
      rows.forEach((r, i) => {
        const norm = normalizeName(r.name);
        if (existingByNorm.has(norm)) {
          const existingName = existingByNorm.get(norm)!;
          r.warning = `Trùng với "${existingName}" đã có trong lớp`;
        } else if (seenInFile.has(norm)) {
          const firstIdx = seenInFile.get(norm)!;
          r.warning = `Có thể trùng với dòng ${firstIdx + 1}`;
          if (!rows[firstIdx].warning) {
            rows[firstIdx].warning = `Có thể trùng với dòng ${i + 1}`;
          }
        } else {
          seenInFile.set(norm, i);
        }
      });

      setImportRows(rows);
      setImportModalOpen(true);
    } catch {
      toast.error('Đọc file thất bại, vui lòng kiểm tra định dạng.');
    }
  };

  const handleConfirmImport = async () => {
    const valid = importRows.filter((r) => !r.error && r.name);
    if (valid.length === 0) return;
    setImporting(true);
    setImportProgress(0);
    let success = 0;
    for (let i = 0; i < valid.length; i++) {
      try {
        const created = await studentService.create({
          ...valid[i],
          customer: selectedCustomer!._id,
        });
        setStudents((prev) => [...prev, created]);
        if (created.gender === 'male') setTotalMale((v) => v + 1);
        else if (created.gender === 'female') setTotalFemale((v) => v + 1);
        success++;
      } catch {
        // continue on individual failure
      }
      setImportProgress(Math.round(((i + 1) / valid.length) * 100));
    }
    setImporting(false);
    setImportModalOpen(false);
    setImportRows([]);
    toast.success(`Đã import ${success}/${valid.length} học sinh.`);
  };

  const doDelete = async () => {
    if (!confirmId) return;
    try {
      await studentService.remove(confirmId);
      const removed = students.find((s) => s._id === confirmId);
      setStudents((prev) => prev.filter((s) => s._id !== confirmId));
      if (removed?.gender === 'male') setTotalMale((v) => Math.max(0, v - 1));
      else if (removed?.gender === 'female') setTotalFemale((v) => Math.max(0, v - 1));
      toast.success('Đã xoá học sinh.');
    } catch {
      toast.error('Xoá thất bại, vui lòng thử lại.');
    }
    setConfirmId(null);
  };

  const selectedStudents = students.filter((s) => selectedIds.has(s._id));
  const selectStudents = (list: StudentResponse[], checked: boolean) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const s of list) {
        if (checked) next.add(s._id);
        else next.delete(s._id);
      }
      return next;
    });

  const doBulkDelete = async () => {
    if (bulkDeleting || selectedStudents.length === 0) return;
    setBulkDeleting(true);
    try {
      const { requested, deleted } = await studentService.removeBulk(
        selectedStudents.map((s) => s._id),
      );
      if (deleted < requested) {
        toast.warn(
          `Đã xoá ${deleted} học sinh, bỏ qua ${requested - deleted} (đã bị xoá trước đó hoặc không có quyền).`,
        );
      } else {
        toast.success(`Đã xoá ${deleted} học sinh.`);
      }
      setSelectedIds(new Set());
    } catch {
      toast.error('Xoá thất bại, vui lòng thử lại.');
    } finally {
      setConfirmBulk(false);
      setBulkDeleting(false);
      // Thành công hay lỗi đều tải lại để danh sách / số đếm khớp với máy chủ
      setReloadKey((k) => k + 1);
    }
  };

  // Nêu tên trong hộp xác nhận: học sinh đã chọn có thể đang bị bộ lọc / tìm kiếm ẩn đi
  const selectedNames =
    selectedStudents
      .slice(0, 5)
      .map((s) => s.name)
      .join(', ') +
    (selectedStudents.length > 5 ? ` và ${selectedStudents.length - 5} học sinh khác` : '');

  const bulkActions = (
    <>
      <span className="min-w-0 flex-1 text-foreground">
        Đã chọn <b className="tabular">{selectedStudents.length}</b> học sinh
      </span>
      <Button variant="ghost" size="sm" onClick={() => setSelectedIds(new Set())}>
        Bỏ chọn
      </Button>
      <Button variant="destructive" size="sm" onClick={() => setConfirmBulk(true)}>
        <Trash2 />
        Xoá ({selectedStudents.length})
      </Button>
    </>
  );

  const excelActions = (
    <>
      <Button
        variant="outline"
        onClick={() => importFileRef.current?.click()}
        disabled={disabledAll}
      >
        <Upload />
        Nhập từ Excel
      </Button>
      <Button
        variant="outline"
        onClick={handleExportExcel}
        disabled={disabledAll || students.length === 0}
      >
        <Download />
        Xuất Excel
      </Button>
    </>
  );

  // Mobile: Excel là việc ngồi bàn → gom vào menu "…" cạnh ô chọn lớp
  const excelMenu = (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="h-[42px] w-[42px] shrink-0 md:hidden"
          aria-label="Nhập / xuất Excel"
          disabled={disabledAll}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => importFileRef.current?.click()}>
          <Upload className="h-4 w-4" />
          Nhập từ Excel
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={handleExportExcel} disabled={students.length === 0}>
          <Download className="h-4 w-4" />
          Xuất Excel
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const deletingStudent = students.find((s) => s._id === confirmId);
  const editingRequests = editing ? sizeChanges.byStudent.get(editing._id)?.items : undefined;
  const sizeStudentCount = sizeChanges.byStudent.size;
  const showTabs = !!selectedCustomer && !noSchedule;

  return (
    <div className="flex flex-col md:min-h-0 md:flex-1">
      {!embedded && (
        <PageHeader
          title="Thông tin học sinh"
          className="max-md:mb-0 max-md:gap-0 max-md:border-0 max-md:pb-0"
          action={
            selectedCustomer ? (
              <div className="flex gap-2 max-md:hidden">{excelActions}</div>
            ) : undefined
          }
        />
      )}
      <input
        ref={importFileRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={handleImportFileChange}
      />

      {/* Class selector */}
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border bg-card p-3.5">
        {embedded && (
          <>
            <div className="flex gap-2 max-md:hidden">{excelActions}</div>
            {excelMenu}
          </>
        )}
        {!embedded && (
          <div className="flex w-full gap-2 md:w-auto">
            <Label className="sr-only">Chọn lớp</Label>
            <div className="relative min-w-0 flex-1 md:w-[400px] md:flex-none">
              <School className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Combobox
                className="pl-9 max-md:h-[42px] max-md:bg-muted max-md:font-semibold"
                options={customers.map((c) => classShootOption(c, ' · '))}
                value={selectedCustomer?._id ?? ''}
                onChange={(v) => setSelectedCustomer(customers.find((c) => c._id === v) ?? null)}
                placeholder="Chọn lớp…"
                compactOnMobile
              />
            </div>
            {selectedCustomer && excelMenu}
          </div>
        )}
        {selectedCustomer && schedules && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            {/* Ô chọn lớp (desktop) đã hiện ngày chụp */}
            <span className={cn('inline-flex items-center gap-1.5', !embedded && 'md:hidden')}>
              <Calendar className="h-4 w-4" />
              <span className="md:max-2xl:sr-only">Ngày chụp</span>
              {formatDate(schedules.shootDate)}
            </span>
            {schedules.package && (
              <span className="inline-flex items-center gap-1.5">
                <Gift className="h-4 w-4" />
                {schedules.package.name}
              </span>
            )}
          </div>
        )}
        {selectedCustomer && (
          <div className="flex flex-wrap items-center gap-1 sm:ml-auto max-md:grid max-md:w-full max-md:grid-cols-2 max-md:gap-1.5 max-md:border-t max-md:pt-2.5">
            <Button
              variant="ghost"
              className="max-md:h-10 max-md:bg-muted max-md:font-semibold md:px-2.5"
              onClick={handleCopy}
              disabled={disabledAll}
              title={`Gửi cho lớp để học sinh tự điền số đo: ${publicUrl}`}
              aria-label="Copy link nhập liệu gửi cho lớp"
            >
              {copied ? (
                <ClipboardCheck className="text-emerald-500" />
              ) : (
                <Link2 className="text-muted-foreground" />
              )}
              {copied ? (
                <>
                  <span className="max-md:hidden">Đã copy link nhập liệu!</span>
                  <span className="md:hidden">Đã copy link</span>
                </>
              ) : (
                <>
                  <span className="max-md:hidden md:max-2xl:hidden">Copy link nhập liệu</span>
                  <span className="md:max-2xl:inline 2xl:hidden">Link nhập liệu</span>
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              className="max-md:h-10 max-md:bg-muted max-md:font-semibold md:px-2.5"
              onClick={handleCopyInfo}
              disabled={disabledAll || students.length === 0}
              title="Gửi bên đồ: sĩ số, số bộ từng trang phục, người nhận"
              aria-label="Copy thông tin gửi đồ cho bên đồ"
            >
              {copiedInfo ? (
                <ClipboardCheck className="text-emerald-500" />
              ) : (
                <Box className="text-muted-foreground" />
              )}
              {copiedInfo ? (
                <>
                  <span className="max-md:hidden">Đã copy thông tin gửi đồ!</span>
                  <span className="md:hidden">Đã copy</span>
                </>
              ) : (
                <>
                  <span className="max-md:hidden md:max-2xl:hidden">Copy thông tin gửi đồ</span>
                  <span className="md:max-2xl:inline 2xl:hidden">Thông tin gửi đồ</span>
                </>
              )}
            </Button>
            <span className="sr-only" aria-live="polite">
              {copied ? 'Đã copy link nhập liệu' : copiedInfo ? 'Đã copy thông tin gửi đồ' : ''}
            </span>
          </div>
        )}
      </div>

      {/* Empty state */}
      {!selectedCustomer && (
        <div className="rounded-lg border bg-card py-16 text-center text-muted-foreground">
          <div className="mb-3 flex justify-center">
            <School className="h-10 w-10 text-muted-foreground/70" />
          </div>
          <p className="text-base font-medium text-foreground">
            Chọn lớp ở ô phía trên để xem học sinh
          </p>
          <p className="mx-auto mt-1 max-w-sm px-4 text-sm">
            Copy link nhập liệu gửi cho lớp để học sinh tự điền số đo và trang phục.
          </p>
        </div>
      )}

      {/* No-schedule warning */}
      {selectedCustomer && noSchedule && (
        <div className="rounded-lg p-4 mb-4 bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200 text-sm flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Lớp này chưa có lịch chụp. Vui lòng tạo lịch chụp trước khi thêm/nhập học sinh hoặc copy
            thông tin.
          </span>
        </div>
      )}

      {/* Tabs: Học sinh / Đổi size */}
      {showTabs && (
        <div
          role="tablist"
          aria-label="Nội dung lớp"
          className="mb-3 inline-flex h-10 w-full items-center gap-0.5 rounded-md bg-muted p-[3px] md:mb-4 md:h-9 md:w-auto md:self-start"
        >
          {(
            [
              { v: 'students', label: 'Học sinh', count: students.length },
              { v: 'sizes', label: 'Đổi size', count: sizeStudentCount },
            ] as const
          ).map((t) => (
            <button
              key={t.v}
              type="button"
              role="tab"
              id={`size-tab-${t.v}`}
              aria-selected={tab === t.v}
              aria-controls={`size-panel-${t.v}`}
              onClick={() => setTab(t.v)}
              className={cn(
                'inline-flex h-full flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[5px] px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                tab === t.v
                  ? 'bg-card font-semibold text-foreground shadow-[0_1px_2px_rgba(28,26,23,0.12)]'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.v === 'sizes' && <Shirt className="h-4 w-4" />}
              {t.label}
              <span
                className={cn(
                  'tabular rounded px-1.5 text-xs',
                  t.v === 'sizes' && t.count > 0
                    ? 'bg-amber-500/[0.14] font-semibold text-amber-900 dark:text-amber-300'
                    : 'bg-background/70 text-muted-foreground',
                )}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {showTabs && tab === 'sizes' && (
        <div role="tabpanel" id="size-panel-sizes" aria-labelledby="size-tab-sizes">
          <SizeChangePanel
            customerId={selectedCustomer._id}
            classLine={[selectedCustomer.className, getSchoolName(selectedCustomer)]
              .filter(Boolean)
              .join(' · ')}
            state={sizeChanges}
          />
        </div>
      )}

      {/* Student list */}
      {selectedCustomer && tab === 'students' && (
        <div
          role={showTabs ? 'tabpanel' : undefined}
          id="size-panel-students"
          aria-labelledby={showTabs ? 'size-tab-students' : undefined}
          className="flex flex-col max-md:pb-16 md:min-h-0 md:flex-1"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 max-md:flex-col max-md:items-stretch max-md:gap-2.5">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
              <h2 className="font-display text-lg font-bold text-foreground max-md:sr-only">
                Danh sách học sinh
              </h2>
              {loadingStudents ? (
                <Skeleton className="h-4 w-56" />
              ) : studentsError ? null : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <span className="tabular">
                      <span className="font-semibold text-foreground">{students.length}</span>/
                      {selectedCustomer.total} đã điền
                    </span>
                    <span
                      className="h-1 w-16 overflow-hidden rounded-full bg-foreground/10"
                      role="progressbar"
                      aria-label={`Đã điền ${students.length}/${selectedCustomer.total} học sinh`}
                      aria-valuemin={0}
                      aria-valuemax={selectedCustomer.total}
                      aria-valuenow={students.length}
                    >
                      <span
                        className="block h-full rounded-full bg-foreground/70 transition-all"
                        style={{ width: `${fillPercent}%` }}
                      />
                    </span>
                  </span>
                  <span className="tabular">
                    Nam <span className="font-semibold text-foreground">{totalMale}</span>
                    {' · '}
                    Nữ <span className="font-semibold text-foreground">{totalFemale}</span>
                  </span>
                  {duplicateNorms.size > 0 && (
                    <button
                      type="button"
                      aria-pressed={filter === 'dup'}
                      title="Kiểm tra lại trước khi gửi đồ"
                      onClick={() => setFilter((f) => (f === 'dup' ? 'all' : 'dup'))}
                      className={cn(
                        'inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent bg-amber-500/[0.14] px-2.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-500/25 dark:text-amber-300',
                        filter === 'dup' && 'border-amber-700/50 dark:border-amber-400/60',
                      )}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span className="tabular">{duplicateCount} trùng tên</span>
                    </button>
                  )}
                  {incompleteCount > 0 && (
                    <button
                      type="button"
                      aria-pressed={filter === 'incomplete'}
                      title="Học sinh thiếu chiều cao, cân nặng hoặc chưa chọn trang phục"
                      onClick={() => setFilter((f) => (f === 'incomplete' ? 'all' : 'incomplete'))}
                      className={cn(
                        'inline-flex h-8 items-center gap-1.5 rounded-md border border-transparent bg-muted px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-foreground/10',
                        filter === 'incomplete' && 'border-foreground/40',
                      )}
                    >
                      <span className="tabular">{incompleteCount} thiếu thông tin</span>
                    </button>
                  )}
                  {filter !== 'all' && (
                    <Button
                      variant="link"
                      size="sm"
                      className="h-auto px-0"
                      onClick={() => setFilter('all')}
                    >
                      Hiện tất cả
                    </Button>
                  )}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <div className="relative min-w-0 flex-1 md:w-64 md:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  className="h-10 rounded-md bg-card pl-9 md:h-9"
                  placeholder="Tìm học sinh…"
                  aria-label="Tìm học sinh"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button
                variant="gradient"
                className="max-md:hidden"
                onClick={openCreate}
                disabled={noSchedule}
              >
                <Plus />
                Thêm học sinh
              </Button>
            </div>
          </div>

          {/* Mobile: nút chính trong vùng ngón cái, ngay trên thanh tab */}
          {!noSchedule && (
            <div className="pointer-events-none fixed inset-x-0 bottom-[calc(68px+max(16px,env(safe-area-inset-bottom)))] z-10 px-4 pb-3 md:hidden">
              {selectedStudents.length > 0 ? (
                <div
                  role="region"
                  aria-label="Xoá học sinh đã chọn"
                  className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-lg border border-foreground/20 bg-card px-3 py-1.5 text-sm shadow-[0_6px_16px_rgba(28,26,23,0.18)]"
                >
                  {bulkActions}
                </div>
              ) : (
                <Button
                  variant="gradient"
                  className="pointer-events-auto h-11 w-full shadow-[0_6px_16px_rgba(28,26,23,0.18)]"
                  onClick={openCreate}
                >
                  <UserPlus />
                  Thêm học sinh
                </Button>
              )}
            </div>
          )}

          {selectedStudents.length > 0 && (
            <div
              role="region"
              aria-label="Xoá học sinh đã chọn"
              className={cn(
                'mb-3 flex items-center gap-2 rounded-lg border border-foreground/20 bg-card px-3 py-2 text-sm',
                // Mobile đã có thanh cố định ở đáy, trừ khi lớp chưa có lịch chụp
                !noSchedule && 'max-md:hidden',
              )}
            >
              {bulkActions}
            </div>
          )}

          {studentsError ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-3 rounded-lg border bg-card px-4 py-10 text-center"
            >
              <p className="text-sm font-medium text-foreground">
                Không tải được danh sách học sinh
              </p>
              <p className="text-sm text-muted-foreground">Kiểm tra kết nối mạng rồi thử lại.</p>
              <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                <RefreshCw />
                Thử lại
              </Button>
            </div>
          ) : loadingStudents ? (
            <>
              <div className="max-md:hidden">
                <TableSkeleton cols={7} rows={4} />
              </div>
              <div className="space-y-2.5 md:hidden">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-36 w-full rounded-lg" />
                ))}
              </div>
            </>
          ) : (
            (() => {
              const displayedStudents =
                filter === 'dup'
                  ? students.filter((s) => duplicateNorms.has(normalizeName(s.name)))
                  : filter === 'incomplete'
                    ? students.filter(isIncomplete)
                    : students;
              const sizeBadge = (s: StudentResponse) => {
                const n = sizeChanges.byStudent.get(s._id)?.items.length;
                return n ? (
                  <Badge
                    variant="warning"
                    className="px-2 py-0 font-medium"
                    title={`${n} món cần đổi size`}
                  >
                    <Shirt className="h-3 w-3" />
                    Đổi size{n > 1 ? ` ${n}` : ''}
                  </Badge>
                ) : null;
              };
              const searchKey = foldDiacritics(search);
              const visibleStudents = searchKey
                ? displayedStudents.filter((s) => foldDiacritics(s.name).includes(searchKey))
                : displayedStudents;
              const visibleSelected = visibleStudents.filter((s) => selectedIds.has(s._id)).length;
              const allChecked =
                visibleSelected > 0 && visibleSelected === visibleStudents.length
                  ? true
                  : visibleSelected > 0
                    ? 'indeterminate'
                    : false;
              const studentColumns: Column<StudentResponse>[] = [
                {
                  key: 'select',
                  header: (
                    <label className="-m-2 inline-flex cursor-pointer p-2 align-middle">
                      <Checkbox
                        checked={allChecked}
                        onCheckedChange={(c) => selectStudents(visibleStudents, c === true)}
                        aria-label="Chọn tất cả học sinh đang hiển thị"
                      />
                    </label>
                  ),
                  className: 'w-9',
                  render: (s) => (
                    // label nới vùng bấm: bấm lệch ô chọn không mở form sửa
                    <label className="-m-2 inline-flex cursor-pointer p-2 align-middle">
                      <Checkbox
                        checked={selectedIds.has(s._id)}
                        onCheckedChange={(c) => selectStudents([s], c === true)}
                        aria-label={`Chọn học sinh ${s.name}`}
                      />
                    </label>
                  ),
                },
                {
                  key: 'index',
                  header: '#',
                  className: 'text-muted-foreground tabular',
                  render: (_s, i) => i + 1,
                },
                {
                  key: 'name',
                  header: 'Họ tên',
                  className: 'font-semibold',
                  render: (s) => {
                    const isDup = duplicateNorms.has(normalizeName(s.name));
                    return (
                      <>
                        <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                          {s.name}
                          {isDup && (
                            <Badge variant="warning" className="px-2 py-0 font-medium">
                              trùng tên
                            </Badge>
                          )}
                          {sizeBadge(s)}
                        </span>
                        {s.notes && (
                          <p
                            className="mt-0.5 w-0 min-w-full truncate font-normal text-muted-foreground 2xl:hidden"
                            title={s.notes}
                          >
                            {s.notes}
                          </p>
                        )}
                      </>
                    );
                  },
                },
                {
                  key: 'gender',
                  header: 'Giới tính',
                  render: (s) => <span className="text-foreground">{GENDER_LABEL[s.gender]}</span>,
                },
                {
                  key: 'height',
                  header: 'Chiều cao',
                  align: 'right',
                  className: 'tabular',
                  render: (s) => (s.height != null ? `${s.height} cm` : '—'),
                },
                {
                  key: 'weight',
                  header: 'Cân nặng',
                  align: 'right',
                  className: 'tabular',
                  render: (s) => (s.weight != null ? `${s.weight} kg` : '—'),
                },
                {
                  key: 'costumes',
                  header: 'Trang phục',
                  render: (s) =>
                    s.costumes?.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {s.costumes.map((c) => (
                          <Badge
                            key={c._id}
                            variant="neutral"
                            className="whitespace-nowrap px-2 py-0 font-medium"
                          >
                            {c.name}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    ),
                },
                {
                  key: 'notes',
                  header: 'Ghi chú',
                  className: 'max-2xl:hidden',
                  render: (s) => <span className="text-muted-foreground">{s.notes || '—'}</span>,
                },
                {
                  key: 'actions',
                  header: '',
                  align: 'right',
                  className: 'whitespace-nowrap',
                  render: (s) => (
                    <span className="inline-flex items-center gap-1">
                      <RowActions
                        subject={`học sinh ${s.name}`}
                        primary={{
                          label: 'Sửa',
                          icon: <Pencil className="h-4 w-4" />,
                          onSelect: () => openEdit(s),
                        }}
                        actions={[
                          {
                            label: 'Xoá học sinh',
                            icon: <Trash2 className="h-4 w-4" />,
                            onSelect: () => setConfirmId(s._id),
                            destructive: true,
                          },
                        ]}
                      />
                    </span>
                  ),
                },
              ];
              return (
                <>
                  {/* Desktop table */}
                  <div className="hidden md:flex md:min-h-0 md:flex-1 md:flex-col">
                    <DataTable<StudentResponse>
                      fill
                      dense
                      className="flex-1"
                      data={visibleStudents}
                      keyExtractor={(s) => s._id}
                      columns={studentColumns}
                      onRowClick={(r) => openEdit(r)}
                      rowClassName={(s) =>
                        cn(
                          duplicateNorms.has(normalizeName(s.name)) &&
                            'bg-amber-50 hover:bg-amber-50 dark:bg-amber-500/10 dark:hover:bg-amber-500/10',
                          selectedIds.has(s._id) && 'bg-muted hover:bg-muted dark:bg-muted',
                        )
                      }
                      emptyTitle={
                        searchKey
                          ? 'Không tìm thấy học sinh phù hợp'
                          : filter === 'dup'
                            ? 'Không còn học sinh trùng tên'
                            : filter === 'incomplete'
                              ? 'Học sinh nào cũng đã đủ thông tin'
                              : 'Chưa có học sinh nào'
                      }
                      emptyDescription={
                        searchKey
                          ? 'Thử tên khác, gõ không dấu cũng được.'
                          : filter !== 'all'
                            ? 'Bỏ lọc để xem toàn bộ danh sách.'
                            : 'Copy link nhập liệu gửi cho lớp để học sinh tự điền.'
                      }
                      emptyIcon={<GraduationCap className="h-10 w-10 text-primary" />}
                    />
                    {!searchKey && filter !== 'all' && displayedStudents.length === 0 && (
                      <div className="text-center mt-2">
                        <Button variant="link" size="sm" onClick={() => setFilter('all')}>
                          Hiện tất cả
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Mobile cards */}
                  <div className="space-y-2.5 md:hidden">
                    {visibleStudents.length > 0 && (
                      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 px-3.5 text-sm text-muted-foreground">
                        <Checkbox
                          checked={allChecked}
                          onCheckedChange={(c) => selectStudents(visibleStudents, c === true)}
                        />
                        Chọn tất cả
                      </label>
                    )}
                    {visibleStudents.map((s) => {
                      const isDup = duplicateNorms.has(normalizeName(s.name));
                      return (
                        <div
                          key={s._id}
                          onClick={() => openEdit(s)}
                          className={cn(
                            'cursor-pointer space-y-3 rounded-lg border bg-card p-3.5',
                            isDup && 'border-amber-600/50 dark:border-amber-400/50',
                            selectedIds.has(s._id) && 'border-foreground/40',
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <label
                              className="-my-3 -ml-3.5 -mr-3 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Checkbox
                                checked={selectedIds.has(s._id)}
                                onCheckedChange={(c) => selectStudents([s], c === true)}
                                aria-label={`Chọn học sinh ${s.name}`}
                              />
                            </label>
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-[13px] font-bold text-foreground">
                              {getInitials(s.name)}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <p className="truncate text-base font-semibold text-foreground">
                                {s.name}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs text-muted-foreground">
                                  {GENDER_LABEL[s.gender]}
                                </span>
                                {isDup && <Badge variant="warning">Trùng tên</Badge>}
                                {sizeBadge(s)}
                              </div>
                            </div>
                            <div
                              className="flex shrink-0 items-center gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <RowActions
                                subject={`học sinh ${s.name}`}
                                primary={{
                                  label: 'Sửa',
                                  icon: <Pencil className="h-4 w-4" />,
                                  onSelect: () => openEdit(s),
                                }}
                                actions={[
                                  {
                                    label: 'Xoá học sinh',
                                    icon: <Trash2 className="h-4 w-4" />,
                                    onSelect: () => setConfirmId(s._id),
                                    destructive: true,
                                  },
                                ]}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {[
                              {
                                key: 'height',
                                Icon: Ruler,
                                label: 'Chiều cao',
                                value: s.height != null ? `${s.height} cm` : '—',
                              },
                              {
                                key: 'weight',
                                Icon: Weight,
                                label: 'Cân nặng',
                                value: s.weight != null ? `${s.weight} kg` : '—',
                              },
                            ].map(({ key, Icon, label, value }) => (
                              <div
                                key={key}
                                className="flex min-w-0 items-center gap-2 rounded-md bg-muted px-2.5 py-2"
                              >
                                <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                                  {label}
                                </span>
                                <span className="shrink-0 text-sm font-semibold text-foreground tabular">
                                  {value}
                                </span>
                              </div>
                            ))}
                          </div>
                          {s.costumes?.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs text-muted-foreground">Trang phục</span>
                              {s.costumes.map((c) => (
                                <span
                                  key={c._id}
                                  className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                                >
                                  {c.name}
                                </span>
                              ))}
                            </div>
                          )}
                          {s.notes && (
                            <div className="flex items-start gap-2">
                              <StickyNote className="mt-px h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              <p className="min-w-0 text-xs text-muted-foreground">{s.notes}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {visibleStudents.length === 0 && (
                      <div className="rounded-lg border bg-card py-10 text-center text-muted-foreground">
                        {searchKey ? (
                          'Không tìm thấy học sinh phù hợp'
                        ) : filter !== 'all' ? (
                          <span>
                            Không còn học sinh nào khớp bộ lọc —{' '}
                            <Button
                              variant="link"
                              size="sm"
                              className="h-auto p-0"
                              onClick={() => setFilter('all')}
                            >
                              Hiện tất cả
                            </Button>
                          </span>
                        ) : (
                          'Chưa có học sinh nào. Copy link nhập liệu gửi cho lớp.'
                        )}
                      </div>
                    )}
                    {visibleStudents.length > 0 && (
                      <p className="pt-1 text-center text-xs text-muted-foreground">
                        Hiển thị {visibleStudents.length} học sinh
                      </p>
                    )}
                  </div>
                </>
              );
            })()
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!confirmId}
        onOpenChange={(o) => !o && setConfirmId(null)}
        title="Xoá học sinh?"
        message={`Xoá ${deletingStudent?.name ?? 'học sinh này'} khỏi lớp. Không hoàn tác được.`}
        onConfirm={doDelete}
      />

      <ConfirmDialog
        open={confirmBulk}
        onOpenChange={(o) => !o && !bulkDeleting && setConfirmBulk(false)}
        title={`Xoá ${selectedStudents.length} học sinh?`}
        message={`Xoá ${selectedNames} khỏi lớp, kèm yêu cầu đổi size của họ. Không hoàn tác được.`}
        confirmLabel={bulkDeleting ? 'Đang xoá…' : `Xoá ${selectedStudents.length} học sinh`}
        onConfirm={doBulkDelete}
      />

      {/* Import preview modal */}
      <Modal
        open={importModalOpen}
        onOpenChange={(o) => {
          if (importing) return;
          if (!o) {
            setImportRows([]);
          }
          setImportModalOpen(o);
        }}
        title={`Xem trước dữ liệu import — ${importRows.filter((r) => !r.error).length} học sinh`}
        size="lg"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setImportModalOpen(false);
                setImportRows([]);
              }}
              disabled={importing}
            >
              Huỷ
            </Button>
            <Button
              type="button"
              variant="gradient"
              onClick={handleConfirmImport}
              disabled={importing || importRows.filter((r) => !r.error).length === 0}
            >
              {importing
                ? 'Đang import…'
                : `Import ${importRows.filter((r) => !r.error).length} học sinh`}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Hệ thống đọc được{' '}
            <span className="font-semibold text-foreground">{importRows.length}</span> dòng.
            {importRows.some((r) => r.error) && (
              <span className="text-destructive ml-1">
                {importRows.filter((r) => r.error).length} dòng lỗi sẽ bị bỏ qua.
              </span>
            )}
            {importRows.some((r) => r.warning) && (
              <span className="text-amber-700 dark:text-amber-300 ml-1">
                {importRows.filter((r) => r.warning).length} dòng có thể bị trùng tên.
              </span>
            )}
          </p>
          <div className="max-h-72 overflow-y-auto border rounded-lg">
            <DataTable<ImportRow>
              variant="plain"
              textSize="xs"
              dense
              stickyHeader
              data={importRows}
              keyExtractor={(_r, i) => String(i)}
              rowClassName={(r) =>
                r.error
                  ? 'bg-destructive/10 text-destructive'
                  : r.warning
                    ? 'bg-amber-50 dark:bg-amber-500/10'
                    : 'hover:bg-muted/40'
              }
              columns={[
                {
                  key: 'index',
                  header: '#',
                  className: 'text-muted-foreground',
                  render: (_r, i) => i + 1,
                },
                {
                  key: 'name',
                  header: 'Họ tên',
                  className: 'font-medium',
                  render: (r) => r.name || <span className="italic">trống</span>,
                },
                {
                  key: 'gender',
                  header: 'Giới tính',
                  render: (r) => (
                    <Badge variant={r.gender === 'male' ? 'info' : 'pink'} className="px-2 py-0">
                      {GENDER_LABEL[r.gender] ?? r.gender}
                    </Badge>
                  ),
                },
                {
                  key: 'height',
                  header: 'Cao (cm)',
                  align: 'right',
                  render: (r) => r.height ?? '—',
                },
                {
                  key: 'weight',
                  header: 'Nặng (kg)',
                  align: 'right',
                  render: (r) => r.weight ?? '—',
                },
                {
                  key: 'notes',
                  header: 'Ghi chú',
                  className: 'text-muted-foreground',
                  render: (r) => (
                    <>
                      {r.notes ?? ''}
                      {r.error && <span className="text-destructive ml-1">({r.error})</span>}
                      {r.warning && (
                        <span className="text-amber-700 dark:text-amber-300 ml-1 inline-flex items-center gap-1">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>{r.warning}</span>
                        </span>
                      )}
                    </>
                  ),
                },
              ]}
            />
          </div>
          {importing && (
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Đang import…</span>
                <span>{importProgress}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-primary h-1.5 rounded-full transition-all"
                  style={{ width: `${importProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </Modal>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? 'Sửa học sinh' : 'Thêm học sinh'}
        initialFocus="stuName"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            {!editing && (
              <Button
                type="submit"
                form="customersizepage-form"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => {
                  addAnotherRef.current = true;
                }}
                className="max-md:hidden"
              >
                Lưu & thêm tiếp
              </Button>
            )}
            <Button
              type="submit"
              form="customersizepage-form"
              variant="gradient"
              disabled={isSubmitting}
            >
              Lưu
            </Button>
          </>
        }
      >
        <form
          id="customersizepage-form"
          onSubmit={(e) => {
            // Lỗi validate thì không giữ cờ "thêm tiếp" sang lần bấm Lưu sau
            handleSubmit(onSubmit, () => {
              addAnotherRef.current = false;
            })(e);
          }}
          className="space-y-3"
        >
          {editingRequests && editingRequests.length > 0 && (
            <div className="rounded-md bg-amber-500/[0.10] px-3 py-2.5 text-sm">
              <p className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-300">
                <Shirt className="h-4 w-4" />
                Học sinh đã gửi yêu cầu đổi size
              </p>
              <ul className="mt-1 space-y-0.5 text-foreground">
                {editingRequests.map((r) => (
                  <li key={r._id} className="flex flex-wrap gap-x-2">
                    <span>{r.costume.name}</span>
                    <span className="font-semibold tabular">
                      {r.currentSize} → {r.newSize}
                    </span>
                    {r.note && <span className="text-muted-foreground">({r.note})</span>}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="mt-1 text-[13px] font-medium text-foreground underline underline-offset-2"
                onClick={() => {
                  setModalOpen(false);
                  setTab('sizes');
                }}
              >
                Xem ở tab Đổi size
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Họ tên" required htmlFor="stuName" className="sm:col-span-2">
              <Input id="stuName" {...register('name', { required: true })} />
            </FormField>
            <FormField label="Giới tính" required>
              <Controller
                name="gender"
                control={control}
                rules={{ required: true }}
                render={({ field }) => (
                  <Select value={field.value ?? 'male'} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Nam</SelectItem>
                      <SelectItem value="female">Nữ</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField
              label="Chiều cao (cm)"
              required
              htmlFor="height"
              error={errors.height?.message}
            >
              <Input
                id="height"
                type="number"
                step="0.1"
                {...register('height', {
                  required: 'Vui lòng nhập chiều cao',
                  valueAsNumber: true,
                  min: { value: 1, message: 'Chiều cao không hợp lệ' },
                })}
              />
            </FormField>
            <FormField
              label="Cân nặng (kg)"
              required
              htmlFor="weight"
              error={errors.weight?.message}
            >
              <Input
                id="weight"
                type="number"
                step="0.1"
                {...register('weight', {
                  required: 'Vui lòng nhập cân nặng',
                  valueAsNumber: true,
                  min: { value: 1, message: 'Cân nặng không hợp lệ' },
                })}
              />
            </FormField>
            <div className="sm:col-span-2 space-y-1.5">
              <Label>Trang phục</Label>
              {visibleCostumes.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  {scheduleCostumes.length === 0
                    ? 'Lịch chụp này chưa cấu hình trang phục.'
                    : 'Không có trang phục phù hợp với giới tính đã chọn.'}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {visibleCostumes.map((c) => (
                    <label
                      key={c._id}
                      className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm cursor-pointer hover:bg-muted"
                    >
                      <input
                        type="checkbox"
                        value={c._id}
                        {...register('costumes')}
                        className="h-4 w-4 rounded border-input text-primary focus:ring-2 focus:ring-ring"
                      />
                      <span>{c.name}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            <FormField label="Ghi chú" htmlFor="notes" className="sm:col-span-2">
              <Textarea id="notes" rows={2} {...register('notes')} />
            </FormField>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CustomerSizePage;
