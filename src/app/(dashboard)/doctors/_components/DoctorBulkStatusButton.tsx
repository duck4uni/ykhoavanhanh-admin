"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Eye, EyeOff, ToggleLeft } from "lucide-react";
import { toast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/shares/dialog-confirm";
import { doctorsHooks } from "@/api/doctorsApi";

/**
 * Nút "Trạng thái" ở header trang Bác sĩ — bật hoặc tạm ngưng hiển thị TOÀN BỘ bác sĩ
 * (PUT /doctors/activate-all, PUT /doctors/deactivate-all).
 *
 * Sau khi sync từ HIS, danh sách lên hơn 1100 người; gạt từng nút trên bảng là không khả thi.
 * Luồng thường dùng: tạm ngưng tất cả -> bật lại tay đúng những bác sĩ thật sự nhận khám.
 *
 * CÓ hộp xác nhận cho cả hai chiều (khác nút Đồng bộ phòng khám): thao tác chạm tới toàn bộ
 * bản ghi và đổi ngay những gì bệnh nhân nhìn thấy trên app, nên bấm nhầm là thấy hậu quả
 * tức thì. Đảo lại được bằng chiều ngược lại, nhưng sẽ mất các lựa chọn bật/tắt thủ công
 * trước đó — cảnh báo này nằm trong nội dung dialog.
 */
export function DoctorBulkStatusButton() {
  const [open, setOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<"activate" | "deactivate" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const bulkStatus = doctorsHooks.useBulkStatus({
    onSuccess: (data) => {
      if (data.affected === 0) {
        toast.success("Không có bác sĩ nào cần đổi trạng thái");
      } else {
        toast.success(data.message);
      }
    },
    onError: (error) => toast.error(error.message || "Đổi trạng thái hàng loạt thất bại"),
  });

  function handlePick(action: "activate" | "deactivate") {
    setOpen(false);
    setPendingAction(action);
  }

  function handleConfirm() {
    const activate = pendingAction === "activate";
    setPendingAction(null);
    bulkStatus.mutate(activate);
  }

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          disabled={bulkStatus.isPending}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-60"
        >
          <ToggleLeft className="h-4 w-4" />
          {bulkStatus.isPending ? "Đang xử lý..." : "Trạng thái"}
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>

        {open && (
          <div className="absolute right-0 z-20 mt-2 w-72 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
            <button
              type="button"
              onClick={() => handlePick("activate")}
              className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-secondary"
            >
              <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-success-light text-success">
                <Eye className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium text-foreground">Hoạt động tất cả</span>
                <span className="block text-xs text-muted-foreground">Hiện toàn bộ bác sĩ trên app</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => handlePick("deactivate")}
              className="flex w-full items-start gap-3 border-t border-slate-100 px-4 py-3 text-left transition-colors hover:bg-surface-secondary"
            >
              <span className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <EyeOff className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-medium text-foreground">Tạm ngưng tất cả</span>
                <span className="block text-xs text-muted-foreground">Ẩn toàn bộ bác sĩ khỏi app</span>
              </span>
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        onOpenChange={(value) => !value && setPendingAction(null)}
        variant="warning"
        title={pendingAction === "activate" ? "Hoạt động tất cả bác sĩ" : "Tạm ngưng tất cả bác sĩ"}
        description={
          pendingAction === "activate"
            ? "Toàn bộ bác sĩ đang tạm ngưng sẽ hiển thị trở lại trên app đặt khám. Các bác sĩ đã xoá vẫn giữ nguyên trạng thái ẩn. Bạn có chắc chắn?"
            : "Toàn bộ bác sĩ sẽ bị ẩn khỏi app đặt khám cho tới khi được bật lại. Những lựa chọn bật/tắt thủ công trước đó sẽ mất. Bạn có chắc chắn?"
        }
        confirmLabel={pendingAction === "activate" ? "Hoạt động tất cả" : "Tạm ngưng tất cả"}
        isLoading={bulkStatus.isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
