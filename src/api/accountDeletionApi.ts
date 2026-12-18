/**
 * Yêu cầu xoá tài khoản (xoá mềm) — API công khai, không cần token. Hai bước:
 *  1. `requestDeleteAccountOtp`: SĐT + mật khẩu -> backend gửi OTP qua SMS.
 *  2. `confirmDeleteAccount`: SĐT + OTP -> xoá mềm tài khoản.
 * Dùng cho trang `/delete-account` (URL gửi Google Play).
 */

import { apiPost } from "@/lib/axios";

export interface RequestDeleteOtpPayload {
  phone: string;
  password: string;
}

export interface ConfirmDeleteAccountPayload {
  phone: string;
  otp: string;
}

export async function requestDeleteAccountOtp(payload: RequestDeleteOtpPayload): Promise<void> {
  const res = await apiPost<null>("/auth/delete-account/send-otp", payload);
  if (res.data.status !== "success") {
    throw new Error(res.data.message || "Không thể gửi mã OTP");
  }
}

export async function confirmDeleteAccount(payload: ConfirmDeleteAccountPayload): Promise<void> {
  const res = await apiPost<{ deleted: boolean }>("/auth/delete-account", payload);
  if (res.data.status !== "success") {
    throw new Error(res.data.message || "Không thể xoá tài khoản");
  }
}
