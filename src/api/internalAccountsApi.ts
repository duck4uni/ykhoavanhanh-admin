/**
 * Internal Accounts API - Create Internal Staff Accounts
 * Base path: /api/v1.0/internal-accounts
 */

import { apiPost, apiPut } from "@/lib/axios";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { userKeys } from "./userApi";

// ─── Types ─────────────────────────────────────────────────────────────────

export interface ApiInternalAccount {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  is_active: boolean;
  is_admin: boolean;
  created_at: string;
  user_roles: Array<{
    id: string;
    user_id: string;
    role_id: string;
    role: {
      id: string;
      role_name: string;
      description: string | null;
      receptionist: boolean;
      membership: boolean;
      marketing: boolean;
      accountant: boolean;
      customer_service: boolean;
    };
  }>;
}

export interface CreateInternalAccountPayload {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  role_id: string;
}

/**
 * Backend (PUT /internal-accounts/{id}) chỉ nhận đúng 4 trường này và trả 400 kèm tên trường nếu
 * gửi thừa. Mật khẩu và vai trò KHÔNG đổi ở đây: mật khẩu đi luồng riêng, vai trò ghi qua
 * user-roles (useCreateUserRole / useDeleteUserRole).
 */
export interface UpdateInternalAccountPayload {
  full_name?: string;
  email?: string;
  phone?: string;
  is_active?: boolean;
}

// ─── Query Keys ────────────────────────────────────────────────────────────────

const internalAccountsBase = ["internal-accounts"] as const;

export const internalAccountKeys = {
  all: internalAccountsBase,
  create: [...internalAccountsBase, "create"] as const,
};

// ─── Service Functions ─────────────────────────────────────────────────────

async function createInternalAccount(
  payload: CreateInternalAccountPayload
): Promise<ApiInternalAccount> {
  const res = await apiPost<ApiInternalAccount>("/internal-accounts", payload);
  if (res.data.status === "success" && res.data.responseData) {
    return res.data.responseData;
  }
  throw new Error(res.data.message || "Tạo tài khoản nội bộ thất bại");
}

async function updateInternalAccount({
  id,
  payload,
}: {
  id: string;
  payload: UpdateInternalAccountPayload;
}): Promise<ApiInternalAccount> {
  const res = await apiPut<ApiInternalAccount>(`/internal-accounts/${id}`, payload);
  if (res.data.status === "fail") {
    throw new Error(res.data.message || "Cập nhật tài khoản nội bộ thất bại");
  }
  return res.data.responseData as ApiInternalAccount;
}

async function resetInternalAccountPassword({
  id,
  password,
}: {
  id: string;
  password: string;
}): Promise<void> {
  // Backend từ chối mọi trường ngoài `password`, nên KHÔNG gửi kèm confirm_password ở đây.
  const res = await apiPut(`/internal-accounts/${id}/password`, { password });
  if (res.data.status === "fail") {
    throw new Error(res.data.message || "Đặt lại mật khẩu thất bại");
  }
}

// ─── Hooks ─────────────────────────────────────────────────────────────

export function useCreateInternalAccount(options?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createInternalAccount,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: internalAccountKeys.all });
      options?.onSuccess?.();
    },
    onError: (error) => options?.onError?.(error),
  });
}

/**
 * Thay cho useUpdateUser ở màn sửa tài khoản nội bộ: PUT /users/{id} chỉ cho sửa CHÍNH MÌNH
 * (chặn cứng targetUserId !== userId, không có nhánh admin) nên admin sửa người khác luôn nhận 403.
 *
 * Giữ nguyên chữ ký { id, payload } của useUpdateUser để chỗ gọi .mutate() không phải sửa gì.
 * Vẫn invalidate userKeys vì màn này đọc dữ liệu qua useUserById (GET /users/{id} — endpoint đó
 * CÓ nhánh admin nên không cần đổi).
 */
export function useUpdateInternalAccount(options?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateInternalAccount,
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: internalAccountKeys.all });
      queryClient.invalidateQueries({ queryKey: userKeys.all });
      queryClient.invalidateQueries({ queryKey: userKeys.detail(id) });
      options?.onSuccess?.();
    },
    onError: (error) => options?.onError?.(error),
  });
}

/**
 * Super admin đặt lại mật khẩu hộ một tài khoản (PUT /internal-accounts/{id}/password).
 * Dùng khi người dùng không tự đặt được — ví dụ OTP không gửi được nên kẹt ở bước xác thực.
 *
 * KHÔNG invalidate query nào: mật khẩu không hiển thị ở đâu trên UI nên không có cache để làm mới.
 * Backend huỷ toàn bộ phiên đăng nhập cũ của tài khoản đó sau khi đổi.
 */
export function useResetInternalAccountPassword(options?: {
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}) {
  return useMutation({
    mutationFn: resetInternalAccountPassword,
    onSuccess: () => options?.onSuccess?.(),
    onError: (error) => options?.onError?.(error),
  });
}