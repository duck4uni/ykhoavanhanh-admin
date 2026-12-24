"use client";

import { RefreshCw } from "lucide-react";
import { toast } from "@/components/ui/Toast";
import { roomsHooks } from "@/api/roomsApi";

/**
 * Nút "Đồng bộ từ HIS" ở header trang Phòng khám — gọi POST /rooms/sync (§8 tài liệu HIS:
 * {url}/api/room/?ip=&idbv=).
 *
 * KHÔNG có hộp xác nhận như bên Bác sĩ, vì backend chỉ INSERT phòng có cặp
 * (exam_area_id, room_id) chưa tồn tại — phòng đã có bị bỏ qua, không ghi đè. Thao tác này
 * không phá dữ liệu đã chỉnh tay nên bắt người dùng xác nhận là thừa.
 *
 * Chuyên khoa và Khu vực khám không có nút tương tự vì tài liệu HIS không có endpoint nào
 * cho hai thứ đó — chúng là dữ liệu do BV tự nhập, không phải dữ liệu đồng bộ.
 */
export function ClinicSyncButton() {
  const sync = roomsHooks.useSyncFromHis({
    onSuccess: (data) => {
      if (data.inserted === 0) {
        toast.success(`Không có phòng khám mới từ HIS (đã có sẵn ${data.skipped} phòng)`);
      } else {
        toast.success(`Đồng bộ thành công: thêm mới ${data.inserted} phòng, bỏ qua ${data.skipped} phòng đã có`);
      }
    },
    onError: (error) => toast.error(error.message || "Đồng bộ phòng khám từ HIS thất bại"),
  });

  return (
    <button
      type="button"
      onClick={() => sync.mutate()}
      disabled={sync.isPending}
      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-60"
    >
      <RefreshCw className={`h-4 w-4 ${sync.isPending ? "animate-spin" : ""}`} />
      {sync.isPending ? "Đang đồng bộ..." : "Đồng bộ từ HIS"}
    </button>
  );
}
