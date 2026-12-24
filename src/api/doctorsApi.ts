import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
  type UseMutationOptions,
  type UseQueryResult,
} from "@tanstack/react-query";
import { api, apiGet, apiPost, apiPut, apiDelete } from "@/lib/axios";
import { createApi } from "./createApi";

// ─── HIS Doctor Type (khớp api.md) ────────────────────────────────────────

export interface DoctorSpecialty {
  id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
}

export interface HisDoctor {
  /** UUID nội bộ nếu API trả về; fallback về doctorid với response HIS cũ. */
  id: string;
  /** Mã bác sĩ HIS, normalize từ doctor_id/doctorid. */
  doctorid: string;
  /** Tên bác sĩ, normalize từ doctor_name/doctorname. */
  doctorname: string;
  description: string | null;
  updatetime: string;
  specialty_id?: string | null;
  specialty?: DoctorSpecialty | null;
  avatar_url?: string | null;
  his_updated_at?: string | null;
  synced_at?: string | null;
  created_at?: string;
  updated_at?: string;
  is_delete?: boolean;
  academic_degree?: string | null;
  academic_title?: string | null;
  phone?: string | null;
  email?: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  booking_note?: string | null;
  booking_group?: string | null;
  status?: string | null;
  display_group?: number | null;
  display_priority?: number | null;
  raw_data?: Record<string, unknown> | null;
}

type DoctorApiItem = Partial<HisDoctor> & {
  doctor_id?: string | null;
  doctor_name?: string | null;
  raw_data?: Record<string, unknown> | null;
};

export interface PaginatedDoctors {
  count: number;
  rows: HisDoctor[];
  totalPages: number;
  currentPage: number;
}

type DoctorsListResponse =
  | DoctorApiItem[]
  | {
      count: number;
      rows: DoctorApiItem[];
      totalPages: number;
      currentPage: number;
    };

function normalizeDoctor(item: DoctorApiItem): HisDoctor {
  const raw = item.raw_data ?? null;
  const rawDoctorId = typeof raw?.doctorid === "string" ? raw.doctorid : undefined;
  const rawDoctorName = typeof raw?.doctorname === "string" ? raw.doctorname : undefined;
  const rawUpdateTime = typeof raw?.updatetime === "string" ? raw.updatetime : undefined;
  const doctorid = item.doctorid ?? item.doctor_id ?? rawDoctorId ?? item.id ?? "";
  return {
    ...item,
    id: item.id ?? doctorid,
    doctorid,
    doctorname: item.doctorname ?? item.doctor_name ?? rawDoctorName ?? "—",
    description: item.description ?? (typeof raw?.description === "string" ? raw.description : null),
    updatetime: item.updatetime ?? rawUpdateTime ?? item.updated_at ?? item.synced_at ?? "",
    raw_data: raw,
  };
}

function normalizeDoctorList(data: DoctorsListResponse): HisDoctor[] {
  const rows = Array.isArray(data) ? data : data.rows;
  return rows.map(normalizeDoctor);
}

export interface CreateDoctorPayload {
  doctor_id: string;
  doctor_name: string;
  description?: string | null;
  specialty_id?: string;
  avatar_url?: string | null;
  his_updated_at?: string | null;
  academic_degree?: string | null;
  academic_title?: string | null;
  phone?: string | null;
  email?: string | null;
  gender?: string | null;
  date_of_birth?: string | null;
  booking_note?: string | null;
  booking_group?: string | null;
  status?: string;
  display_group?: number | null;
  display_priority?: number | null;
}

export type UpdateDoctorPayload = Partial<CreateDoctorPayload>;

export interface DoctorImportResult {
  row: number;
  doctor_id: string;
  doctor_name: string;
  status: "success" | "error";
  error?: string;
}

export interface DoctorImportReport {
  total: number;
  success: number;
  error: number;
  results: DoctorImportResult[];
}

// ─── Đồng bộ HIS (2 chiều) ──────────────────────────────────────────────────

export interface DoctorSyncFromHisResult {
  message: string;
  total?: number;
  rows?: HisDoctor[];
}

/** Kết quả bật/tạm ngưng hàng loạt — `affected` là số bác sĩ thực sự đổi trạng thái. */
export interface DoctorBulkStatusResult {
  message: string;
  affected: number;
}

export interface DoctorSyncToHisResultRow {
  doctor_id: string;
  doctor_name: string;
  status: "success" | "error";
  error?: string;
}

export interface DoctorSyncToHisResult {
  message: string;
  total: number;
  success: number;
  error: number;
  results: DoctorSyncToHisResultRow[];
}

export interface DoctorListParams {
  currentPage?: number;
  pageSize?: number;
  sortField?: string;
  sortOrder?: "ASC" | "DESC";
  /** Bộ lọc phía server (Sieve). `@=` là chứa, `==` là bằng. VD: `doctor_name@=Nguyễn Văn A`. */
  filters?: string;
}

// ─── CRUD factory ─────────────────────────────────────────────────────────

const { service: baseService, hooks: baseHooks, keys } = createApi<HisDoctor>("doctors");

// ─── Custom service methods ─────────────────────────────────────────────────

export const doctorsService = {
  ...baseService,

  getList: async (params?: DoctorListParams): Promise<HisDoctor[]> => {
    const data = await doctorsService.getPaginatedList(params);
    return data.rows;
  },

  getPaginatedList: async (params?: DoctorListParams): Promise<PaginatedDoctors> => {
    const queryParams: DoctorListParams = {
      sortField: "created_at",
      sortOrder: "DESC",
      ...params,
    };
    const res = await apiGet<DoctorsListResponse>("/doctors", { params: queryParams });
    if (res.data.status === "success" && res.data.responseData) {
      if (Array.isArray(res.data.responseData)) {
        const rows = normalizeDoctorList(res.data.responseData);
        return {
          count: rows.length,
          rows,
          totalPages: 1,
          currentPage: 1,
        };
      }
      return {
        count: res.data.responseData.count,
        rows: normalizeDoctorList(res.data.responseData),
        totalPages: res.data.responseData.totalPages,
        currentPage: res.data.responseData.currentPage,
      };
    }
    throw new Error(res.data.message || "Không thể lấy danh sách bác sĩ");
  },

  getById: async (id: string): Promise<HisDoctor> => {
    const res = await apiGet<DoctorApiItem>(`/doctors/${id}`);
    if (res.data.status === "success" && res.data.responseData) {
      return normalizeDoctor(res.data.responseData);
    }
    throw new Error(res.data.message || "Không thể lấy thông tin bác sĩ");
  },

  create: async (data: CreateDoctorPayload): Promise<HisDoctor> => {
    const res = await apiPost<DoctorApiItem>("/doctors", data);
    if (res.data.status === "success" && res.data.responseData) {
      return normalizeDoctor(res.data.responseData);
    }
    throw new Error(res.data.message || "Tạo bác sĩ thất bại");
  },

  update: async (id: string, data: UpdateDoctorPayload): Promise<HisDoctor> => {
    const res = await apiPut<DoctorApiItem>(`/doctors/${id}`, data);
    if (res.data.status === "success" && res.data.responseData) {
      return normalizeDoctor(res.data.responseData);
    }
    throw new Error(res.data.message || "Cập nhật bác sĩ thất bại");
  },

  remove: async (id: string): Promise<void> => {
    const res = await apiDelete(`/doctors/${id}`);
    if (res.data.status === "fail") {
      throw new Error(res.data.message || "Xóa bác sĩ thất bại");
    }
  },

  downloadTemplate: async (): Promise<Blob> => {
    const res = await api.get<Blob>("/doctors/template", { responseType: "blob" });
    return res.data;
  },

  exportList: async (params?: DoctorListParams): Promise<Blob> => {
    const res = await api.get<Blob>("/doctors/export", { params, responseType: "blob" });
    return res.data;
  },

  importDoctors: async (file: File): Promise<DoctorImportReport> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await apiPost<DoctorImportReport>("/doctors/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    if (res.data.status === "success" && res.data.responseData) {
      return res.data.responseData;
    }
    throw new Error(res.data.message || "Import bác sĩ thất bại");
  },

  /** POST /doctors/sync — lấy dữ liệu bác sĩ từ HIS. `idbv` để trống nếu không cần lọc theo cơ sở. */
  syncFromHis: async (idbv?: string): Promise<DoctorSyncFromHisResult> => {
    const res = await apiPost<{ total?: number; rows?: HisDoctor[] }>("/doctors/sync", undefined, {
      params: idbv ? { idbv } : undefined,
    });
    if (res.data.status === "success") {
      return {
        message: res.data.message || "Đồng bộ dữ liệu từ HIS thành công",
        total: res.data.responseData?.total,
        rows: res.data.responseData?.rows,
      };
    }
    throw new Error(res.data.message || "Đồng bộ từ HIS thất bại");
  },

  /**
   * POST /doctors/sync-to-his — gửi dữ liệu bác sĩ lên HIS. BE trả HTTP 200
   * ngay cả khi có lỗi cục bộ ở một vài bác sĩ — phải đọc `responseData`
   * (total/success/error/results) chứ không chỉ dựa vào HTTP status.
   */
  syncToHis: async (): Promise<DoctorSyncToHisResult> => {
    const res = await apiPost<{ total: number; success: number; error: number; results: DoctorSyncToHisResultRow[] }>(
      "/doctors/sync-to-his",
    );
    const responseData = res.data.responseData;
    if (responseData) {
      return {
        message: res.data.message || "",
        total: responseData.total,
        success: responseData.success,
        error: responseData.error,
        results: responseData.results ?? [],
      };
    }
    throw new Error(res.data.message || "Đồng bộ lên HIS thất bại");
  },

  /**
   * PUT /doctors/activate-all — bật hiển thị TẤT CẢ bác sĩ đang tạm ngưng.
   * Backend chỉ đổi INACTIVE -> ACTIVE và bỏ qua bác sĩ đã xoá mềm, nên gọi lại nhiều lần
   * an toàn (lần sau trả affected = 0).
   */
  activateAll: async (): Promise<DoctorBulkStatusResult> => {
    const res = await apiPut<{ affected?: number }>("/doctors/activate-all");
    if (res.data.status === "success") {
      return {
        message: res.data.message || "Đã bật hiển thị tất cả bác sĩ",
        affected: res.data.responseData?.affected ?? 0,
      };
    }
    throw new Error(res.data.message || "Bật hiển thị hàng loạt thất bại");
  },

  /** PUT /doctors/deactivate-all — tạm ngưng TẤT CẢ bác sĩ đang hiển thị. */
  deactivateAll: async (): Promise<DoctorBulkStatusResult> => {
    const res = await apiPut<{ affected?: number }>("/doctors/deactivate-all");
    if (res.data.status === "success") {
      return {
        message: res.data.message || "Đã tạm ngưng tất cả bác sĩ",
        affected: res.data.responseData?.affected ?? 0,
      };
    }
    throw new Error(res.data.message || "Tạm ngưng hàng loạt thất bại");
  },
};

// ─── Query Keys ───────────────────────────────────────────────────────────

export const doctorsKeys = keys;

// ─── Hooks ────────────────────────────────────────────────────────────────

export const doctorsHooks = {
  ...baseHooks,

  useList: (
    params?: DoctorListParams,
    options?: { enabled?: boolean; staleTime?: number }
  ): UseQueryResult<HisDoctor[], Error> => {
    return useQuery<HisDoctor[], Error>({
      queryKey: doctorsKeys.list(params as unknown as Record<string, unknown>),
      queryFn: () => doctorsService.getList(params),
      staleTime: 1000 * 60 * 2,
      enabled: options?.enabled ?? true,
      ...options,
    });
  },

  usePaginatedList: (
    params?: DoctorListParams,
    options?: { enabled?: boolean; staleTime?: number }
  ): UseQueryResult<PaginatedDoctors, Error> => {
    return useQuery<PaginatedDoctors, Error>({
      queryKey: doctorsKeys.list(params as unknown as Record<string, unknown>),
      queryFn: () => doctorsService.getPaginatedList(params),
      staleTime: 1000 * 60 * 2,
      enabled: options?.enabled ?? true,
      ...options,
    });
  },

  useInfiniteList: (
    params?: DoctorListParams,
    options?: { enabled?: boolean; pageSize?: number }
  ) => {
    const pageSize = options?.pageSize ?? 10;
    return useInfiniteQuery({
      queryKey: [...doctorsKeys.list(params as unknown as Record<string, unknown>), "infinite", pageSize],
      queryFn: ({ pageParam }) => doctorsService.getPaginatedList({ ...params, currentPage: pageParam, pageSize }),
      initialPageParam: 1,
      getNextPageParam: (lastPage) =>
        lastPage.currentPage < lastPage.totalPages ? lastPage.currentPage + 1 : undefined,
      staleTime: 1000 * 60 * 2,
      enabled: options?.enabled ?? true,
    });
  },

  useDetail: (
    id: string | null | undefined,
    options?: { enabled?: boolean; staleTime?: number }
  ): UseQueryResult<HisDoctor, Error> => {
    return useQuery<HisDoctor, Error>({
      queryKey: doctorsKeys.detail(id ?? ""),
      queryFn: () => doctorsService.getById(id!),
      enabled: Boolean(id),
      staleTime: 1000 * 60 * 5,
      ...options,
    });
  },

  useCreate: (
    options?: UseMutationOptions<HisDoctor, Error, CreateDoctorPayload>
  ) => {
    const qc = useQueryClient();
    const { onSuccess: userOnSuccess, onError: userOnError, ...rest } = options ?? {};
    return useMutation<HisDoctor, Error, CreateDoctorPayload>({
      mutationFn: (data) => doctorsService.create(data),
      onSuccess: (data, variables, context) => {
        qc.invalidateQueries({ queryKey: doctorsKeys.all });
        (userOnSuccess as unknown as undefined | ((d: typeof data, v: typeof variables, c: typeof context) => unknown))?.(data, variables, context);
      },
      onError: (error, variables, context) => {
        (userOnError as unknown as undefined | ((e: typeof error, v: typeof variables, c: typeof context) => unknown))?.(error, variables, context);
      },
      ...rest,
    });
  },

  useUpdate: (
    options?: UseMutationOptions<HisDoctor, Error, { id: string; data: UpdateDoctorPayload }>
  ) => {
    const qc = useQueryClient();
    const { onSuccess: userOnSuccess, onError: userOnError, ...rest } = options ?? {};
    return useMutation<HisDoctor, Error, { id: string; data: UpdateDoctorPayload }>({
      mutationFn: ({ id, data }) => doctorsService.update(id, data),
      onSuccess: (data, variables, context) => {
        qc.invalidateQueries({ queryKey: doctorsKeys.all });
        qc.invalidateQueries({ queryKey: doctorsKeys.detail(variables.id) });
        (userOnSuccess as unknown as undefined | ((d: typeof data, v: typeof variables, c: typeof context) => unknown))?.(data, variables, context);
      },
      onError: (error, variables, context) => {
        (userOnError as unknown as undefined | ((e: typeof error, v: typeof variables, c: typeof context) => unknown))?.(error, variables, context);
      },
      ...rest,
    });
  },

  useDelete: (
    options?: UseMutationOptions<void, Error, string>
  ) => {
    const qc = useQueryClient();
    const { onSuccess: userOnSuccess, onError: userOnError, ...rest } = options ?? {};
    return useMutation<void, Error, string>({
      mutationFn: (id) => doctorsService.remove(id),
      onSuccess: (data, variables, context) => {
        qc.invalidateQueries({ queryKey: doctorsKeys.all });
        (userOnSuccess as unknown as undefined | ((d: typeof data, v: typeof variables, c: typeof context) => unknown))?.(data, variables, context);
      },
      onError: (error, variables, context) => {
        (userOnError as unknown as undefined | ((e: typeof error, v: typeof variables, c: typeof context) => unknown))?.(error, variables, context);
      },
      ...rest,
    });
  },

  useImport: (
    options?: UseMutationOptions<DoctorImportReport, Error, File>
  ) => {
    const qc = useQueryClient();
    const { onSuccess: userOnSuccess, onError: userOnError, ...rest } = options ?? {};
    return useMutation<DoctorImportReport, Error, File>({
      mutationFn: (file) => doctorsService.importDoctors(file),
      onSuccess: (data, variables, context) => {
        qc.invalidateQueries({ queryKey: doctorsKeys.all });
        (userOnSuccess as unknown as undefined | ((d: typeof data, v: typeof variables, c: typeof context) => unknown))?.(data, variables, context);
      },
      onError: (error, variables, context) => {
        (userOnError as unknown as undefined | ((e: typeof error, v: typeof variables, c: typeof context) => unknown))?.(error, variables, context);
      },
      ...rest,
    });
  },

  useSyncFromHis: (
    options?: UseMutationOptions<DoctorSyncFromHisResult, Error, string | void>
  ) => {
    const qc = useQueryClient();
    const { onSuccess: userOnSuccess, onError: userOnError, ...rest } = options ?? {};
    return useMutation<DoctorSyncFromHisResult, Error, string | void>({
      mutationFn: (idbv) => doctorsService.syncFromHis(idbv ?? undefined),
      onSuccess: (data, variables, context) => {
        qc.invalidateQueries({ queryKey: doctorsKeys.all });
        (userOnSuccess as unknown as undefined | ((d: typeof data, v: typeof variables, c: typeof context) => unknown))?.(data, variables, context);
      },
      onError: (error, variables, context) => {
        (userOnError as unknown as undefined | ((e: typeof error, v: typeof variables, c: typeof context) => unknown))?.(error, variables, context);
      },
      ...rest,
    });
  },

  /**
   * Bật/tạm ngưng hiển thị TẤT CẢ bác sĩ. `activate` quyết định gọi endpoint nào —
   * gộp vào một hook để component chỉ giữ một trạng thái isPending.
   */
  useBulkStatus: (
    options?: UseMutationOptions<DoctorBulkStatusResult, Error, boolean>
  ) => {
    const qc = useQueryClient();
    const { onSuccess: userOnSuccess, onError: userOnError, ...rest } = options ?? {};
    return useMutation<DoctorBulkStatusResult, Error, boolean>({
      mutationFn: (activate) => (activate ? doctorsService.activateAll() : doctorsService.deactivateAll()),
      onSuccess: (data, variables, context) => {
        qc.invalidateQueries({ queryKey: doctorsKeys.all });
        (userOnSuccess as unknown as undefined | ((d: typeof data, v: typeof variables, c: typeof context) => unknown))?.(data, variables, context);
      },
      onError: (error, variables, context) => {
        (userOnError as unknown as undefined | ((e: typeof error, v: typeof variables, c: typeof context) => unknown))?.(error, variables, context);
      },
      ...rest,
    });
  },

  useSyncToHis: (
    options?: UseMutationOptions<DoctorSyncToHisResult, Error, void>
  ) => {
    const qc = useQueryClient();
    const { onSuccess: userOnSuccess, onError: userOnError, ...rest } = options ?? {};
    return useMutation<DoctorSyncToHisResult, Error, void>({
      mutationFn: () => doctorsService.syncToHis(),
      onSuccess: (data, variables, context) => {
        qc.invalidateQueries({ queryKey: doctorsKeys.all });
        (userOnSuccess as unknown as undefined | ((d: typeof data, v: typeof variables, c: typeof context) => unknown))?.(data, variables, context);
      },
      onError: (error, variables, context) => {
        (userOnError as unknown as undefined | ((e: typeof error, v: typeof variables, c: typeof context) => unknown))?.(error, variables, context);
      },
      ...rest,
    });
  },
};
