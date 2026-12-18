/**
 * Yêu cầu xoá tài khoản (xoá mềm) — API công khai, xác thực bằng SĐT + mật khẩu (không cần token).
 * Dùng cho trang `/delete-account` (URL gửi Google Play).
 */

import { apiPost } from "@/lib/axios";

export interface DeleteAccountPayload {
  phone: string;
  password: string;
}

export async function deleteAccount(payload: DeleteAccountPayload): Promise<void> {
  const res = await apiPost<{ deleted: boolean }>("/auth/delete-account", payload);
  if (res.data.status !== "success") {
    throw new Error(res.data.message || "Không thể xoá tài khoản");
  }
}
