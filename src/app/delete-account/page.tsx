"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import { CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { confirmDeleteAccount, requestDeleteAccountOtp } from "@/api/accountDeletionApi";

const PHONE_RE = /^0\d{9}$/;
const OTP_RE = /^\d{6}$/;
/** Backend chỉ cho gửi lại OTP sau 60s. */
const RESEND_SECONDS = 60;

/**
 * Trang công khai "Yêu cầu xoá tài khoản" — không cần đăng nhập, dùng làm URL xoá tài khoản gửi cho
 * Google Play Console (Data safety → Account deletion). Nằm ngoài route group `(dashboard)` nên không
 * có auth guard; `/delete-account` được khai báo public trong `src/middleware.ts`.
 *
 * Hai bước: SĐT + mật khẩu -> `POST /auth/delete-account/send-otp` (gửi OTP SMS), rồi nhập OTP ->
 * `POST /auth/delete-account` (xoá mềm).
 */
export default function DeleteAccountPage() {
  const [step, setStep] = useState<"credentials" | "otp">("credentials");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  /** Bước 1 (và gửi lại OTP): kiểm SĐT + mật khẩu rồi gửi OTP qua SMS. */
  const sendOtp = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await requestDeleteAccountOtp({ phone: phone.trim(), password });
      setStep("otp");
      setOtp("");
      setResendIn(RESEND_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gửi mã OTP. Vui lòng thử lại sau.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCredentialsSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!PHONE_RE.test(phone.trim())) {
      setError("Số điện thoại không hợp lệ (10 số, bắt đầu bằng 0).");
      return;
    }
    if (!password) {
      setError("Vui lòng nhập mật khẩu.");
      return;
    }
    if (!confirmed) {
      setError("Vui lòng xác nhận bạn muốn xoá tài khoản.");
      return;
    }
    void sendOtp();
  };

  /** Bước 2: nhập OTP -> xoá mềm tài khoản. */
  const handleOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!OTP_RE.test(otp.trim())) {
      setError("Mã OTP gồm 6 chữ số.");
      return;
    }
    setSubmitting(true);
    try {
      await confirmDeleteAccount({ phone: phone.trim(), otp: otp.trim() });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xoá tài khoản. Vui lòng thử lại sau.");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

  const dangerButtonClass =
    "inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60";

  const errorBox = error && (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{error}</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-4 sm:px-6">
          <Image src="/logo/logo-mobile.png" alt="Bệnh viện Vạn Hạnh" width={40} height={40} className="h-10 w-10 object-contain" />
          <span className="text-base font-semibold text-slate-800">Bệnh viện Vạn Hạnh</span>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Yêu cầu xoá tài khoản</h1>
        <p className="mt-2 text-sm text-slate-600">
          Dành cho tài khoản bệnh nhân trên ứng dụng Bệnh viện Vạn Hạnh. Sau khi xoá, bạn sẽ không thể đăng nhập
          hay nhận thông báo bằng tài khoản này nữa.
        </p>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
          <h2 className="text-base font-semibold text-slate-900">Dữ liệu được xử lý như thế nào?</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>Tài khoản bị vô hiệu hoá ngay: không thể đăng nhập, mọi phiên đăng nhập hiện tại bị đăng xuất.</li>
            <li>Số điện thoại, email và liên kết Zalo được gỡ khỏi tài khoản; bạn có thể đăng ký lại tài khoản mới bằng cùng số điện thoại.</li>
            <li>
              Hồ sơ khám bệnh, kết quả cận lâm sàng, lịch khám và giao dịch thanh toán được bệnh viện lưu trữ theo quy
              định của pháp luật về hồ sơ bệnh án, không bị xoá cùng tài khoản.
            </li>
          </ul>
        </section>

        {done ? (
          <div role="status" className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Tài khoản đã được xoá.</p>
              <p className="mt-1">Cảm ơn bạn đã sử dụng dịch vụ của Bệnh viện Vạn Hạnh.</p>
            </div>
          </div>
        ) : step === "credentials" ? (
          <form onSubmit={handleCredentialsSubmit} noValidate className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Bước 1/2 · Xác thực tài khoản</p>
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
                Số điện thoại đăng ký
              </label>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0912345678"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Mật khẩu
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </div>

            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300"
              />
              <span>Tôi hiểu việc xoá tài khoản không thể tự hoàn tác và muốn tiếp tục.</span>
            </label>

            {errorBox}

            <button type="submit" disabled={submitting} className={dangerButtonClass}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Tiếp tục — gửi mã OTP
            </button>

            <p className="text-xs text-slate-500">
              Quên mật khẩu hoặc cần hỗ trợ? Vui lòng liên hệ bộ phận chăm sóc khách hàng của Bệnh viện Vạn Hạnh.
            </p>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} noValidate className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Bước 2/2 · Nhập mã OTP</p>
            <p className="text-sm text-slate-700">
              Chúng tôi đã gửi mã OTP gồm 6 chữ số qua SMS tới <span className="font-semibold">{phone.trim()}</span>.
              Mã có hiệu lực trong 5 phút.
            </p>
            <div>
              <label htmlFor="otp" className="block text-sm font-medium text-slate-700">
                Mã OTP
              </label>
              <input
                id="otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="123456"
                className={`${inputClass} tracking-[0.4em]`}
              />
            </div>

            {errorBox}

            <button type="submit" disabled={submitting} className={dangerButtonClass}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Xác nhận xoá tài khoản
            </button>

            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => {
                  setStep("credentials");
                  setError(null);
                }}
                className="text-slate-500 hover:underline"
              >
                ← Quay lại
              </button>
              <button
                type="button"
                disabled={submitting || resendIn > 0}
                onClick={() => void sendOtp()}
                className="text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
              >
                {resendIn > 0 ? `Gửi lại mã sau ${resendIn}s` : "Gửi lại mã OTP"}
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Bệnh viện Vạn Hạnh
      </footer>
    </div>
  );
}
