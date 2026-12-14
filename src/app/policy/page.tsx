"use client";

import Image from "next/image";
import { policiesHooks } from "@/api/policiesApi";
import { TextViewer } from "@/components/shares/rich-text-editor/text-viewer";
import { LoadingSection } from "@/components/ui/Spinner";
import { formatDateTime } from "@/lib/utils";

/** Tham số lọc public: chỉ lấy chính sách đang hoạt động (backend đã tự loại bản ghi xoá mềm). */
const PUBLIC_POLICY_PARAMS = { pageSize: 100, is_active: true };

/**
 * Trang công khai "Chính sách sử dụng" — không cần đăng nhập, dùng để gửi URL cho Google
 * (Play Console / OAuth consent...). Nằm ngoài route group `(dashboard)` nên không có auth guard;
 * `/policy` được khai báo public trong `src/middleware.ts`.
 */
export default function PublicPolicyPage() {
  const { data, isLoading, isError } = policiesHooks.useList(PUBLIC_POLICY_PARAMS);
  const policies = data?.rows ?? [];

  const lastUpdated = policies.reduce<string | null>((latest, p) => {
    if (!p.updated_at) return latest;
    return !latest || new Date(p.updated_at) > new Date(latest) ? p.updated_at : latest;
  }, null);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-4 sm:px-6">
          <Image src="/logo/logo-mobile.png" alt="Bệnh viện Vạn Hạnh" width={40} height={40} className="h-10 w-10 object-contain" />
          <span className="text-base font-semibold text-slate-800">Bệnh viện Vạn Hạnh</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <h1 className="text-3xl font-bold text-slate-900">Chính sách sử dụng</h1>
        {lastUpdated && (
          <p className="mt-2 text-sm text-slate-500">Cập nhật lần cuối: {formatDateTime(lastUpdated)}</p>
        )}

        {isLoading && (
          <div className="mt-8">
            <LoadingSection text="Đang tải chính sách..." />
          </div>
        )}

        {isError && !isLoading && (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Không thể tải chính sách. Vui lòng thử lại sau.
          </div>
        )}

        {!isLoading && !isError && policies.length === 0 && (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Hiện chưa có chính sách nào.
          </div>
        )}

        {policies.length > 1 && (
          <nav aria-label="Mục lục" className="mt-6 rounded-2xl border border-slate-200 bg-white p-5">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-400">Mục lục</p>
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {policies.map((policy) => (
                <li key={policy.id}>
                  <a href={`#policy-${policy.id}`} className="text-blue-600 hover:underline">
                    {policy.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div className="mt-6 space-y-6">
          {policies.map((policy) => (
            <section
              key={policy.id}
              id={`policy-${policy.id}`}
              className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_1px_3px_0_rgba(0,0,0,0.04)]"
            >
              <h2 className="text-xl font-semibold text-slate-900">{policy.title}</h2>
              {policy.description ? (
                <div className="text-viewer mt-4 text-sm text-slate-700 [overflow-wrap:anywhere]">
                  <TextViewer content={policy.description} />
                </div>
              ) : (
                <p className="mt-4 text-sm text-slate-500">Không có nội dung</p>
              )}
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Bệnh viện Vạn Hạnh
      </footer>
    </div>
  );
}
