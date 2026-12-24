"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Bell,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Database,
  Home,
  LayoutGrid,
  MessageSquare,
  RefreshCw,
  Settings,
  Smartphone,
  Stethoscope,
  TriangleAlert,
  Users,
} from "lucide-react";
import { usePermission } from "@/hooks/usePermission";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Permission, RoleType } from "@/types/permissions";

// ── Navigation schema ─────────────────────────────────────────────────────────

interface NavChild {
  name: string;
  href: string;
  permission?: Permission;
  roles?: RoleType[];
  /** Backend gate `verifyAdmin` (is_admin) — không mã quyền nào mở được. */
  superAdminOnly?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.ElementType;
  href?: string;
  children?: NavChild[];
  permission?: Permission;
  roles?: RoleType[];
  /** Backend gate `verifyAdmin` (is_admin) — không mã quyền nào mở được. */
  superAdminOnly?: boolean;
}

const NAV_GROUPS: NavGroup[] = [
  // Tổng quan - Ai cũng thấy
  {
    id: "dashboard", label: "Tổng quan", icon: Home,
    children: [
      { name: "Dashboard", href: "/" },
      // { name: "Báo cáo", href: "/reports" },
    ],
  },

  // Bệnh nhân - Ai cũng thấy
  {
    id: "patients", label: "Bệnh nhân", icon: Users,
    children: [
      { name: "Danh sách bệnh nhân", href: "/patients" },
      { name: "Danh sách lịch khám", href: "/patients/appointment-bookings" },
      // { name: "Hồ sơ bệnh án", href: "/medical-records" },
    ],
  },

  // Tiếp tân (RECEPTIONIST) - Lập & chỉnh sửa lịch khám, lịch nghỉ phép BS
  {
    id: "receptionist", label: "Tiếp tân", icon: Calendar,
    roles: ["receptionist", "admin"],
    children: [
      { name: "Lịch khám", href: "/appointments" },
      // TODO: { name: "Lịch nghỉ phép BS", href: "/doctor-leaves" },
      // Cấu hình nhắc lịch khám qua OneSignal - BE gate is_admin
      { name: "Cấu hình nhắc lịch", href: "/appointments/reminder-config", superAdminOnly: true },
      // Công tắc đóng/mở đặt lịch trên app bệnh nhân - BE gate is_admin
      { name: "Đóng/mở đặt lịch", href: "/appointments/booking-config", superAdminOnly: true },
    ],
  },

  // CSKH (customer_service=true) - Nhắc hẹn, mẫu tin nhắn, khảo sát, chat, hỏi đáp
  {
    id: "cskh", label: "CSKH", icon: MessageSquare,
    roles: ["cskh", "admin"],
    children: [
      { name: "Chat tư vấn", href: "/chats" },
      { name: "Đánh giá", href: "/reviews" },
      // TODO: { name: "Nhắc hẹn tái khám", href: "/cskh/reminders" },
      // TODO: { name: "Mẫu tin nhắn", href: "/cskh/templates" },
      // TODO: { name: "Khảo sát đánh giá", href: "/cskh/surveys" },
      // TODO: { name: "Báo cáo đánh giá", href: "/cskh/reports" },
      // TODO: { name: "Hỏi đáp", href: "/cskh/questions" },
    ],
  },

  // Marketing (marketing=true) - Chương trình KM, quảng cáo, gói khám
  // {
  //   id: "marketing", label: "Marketing", icon: Tag,
  //   roles: ["marketing", "admin"],
  //   children: [
  //     { name: "Chương trình KM", href: "/promotions" },
  //     // TODO: { name: "Quảng cáo", href: "/marketing/ads" },
  //     // TODO: { name: "Gói khám", href: "/marketing/packages" },
  //   ],
  // },

  // Kế toán (accountant=true) - Thanh toán, đối soát
  {
    id: "accountant", label: "Kế toán", icon: CreditCard,
    roles: ["accountant", "admin"],
    children: [
      { name: "Thanh toán", href: "/payments" },
      { name: "Danh sách lịch khám", href: "/accountant/appointment-bookings" },
      // TODO: { name: "Đối soát ngân hàng", href: "/reconciliation/bank" },
      // TODO: { name: "Đối soát HIS", href: "/reconciliation/his" },
    ],
  },

  // Admin - Đồng bộ phiếu khám, khai báo, hoàn hủy, BC đối soát
  {
    id: "admin-clinical", label: "Lâm sàng", icon: Stethoscope,
    permission: "admin.declare_specialty",
    children: [
      { name: "Khu vực khám", href: "/exam-areas", permission: "admin.manage_exam_room" },
      { name: "Phòng khám", href: "/clinics", permission: "admin.manage_exam_room" },
    ],
  },
  {
    id: "admin-specialties", label: "Chuyên khoa", icon: Stethoscope,
    permission: "admin.declare_specialty",
    children: [
      { name: "Chuyên khoa", href: "/specialties", permission: "admin.declare_specialty" },
      { name: "Bác sĩ", href: "/doctors", permission: "admin.manage_doctor" },
      { name: "Dịch vụ khám", href: "/exam-services", permission: "admin.declare_service_price" },
    ],
  },
  // { id: "admin-operations", label: "Vận hành", icon: Wrench, href: "/operations", permission: "admin.all" },

  // Danh mục dùng chung đồng bộ từ HIS - BE gate is_admin (các route sync)
  {
    id: "his-catalogs", label: "Danh mục HIS", icon: Database,
    superAdminOnly: true,
    children: [
      { name: "Quốc gia", href: "/his-catalogs/countries" },
      { name: "Tỉnh/Thành", href: "/his-catalogs/provinces" },
      // Quận/Huyện cố tình KHÔNG có trong menu: từ 01/07/2025 hành chính VN còn 2 cấp,
      // HIS giữ mỗi tỉnh đúng 1 quận mặc định mã "<mã tỉnh>00" với tên rỗng — hiện lên chỉ
      // gây rối. Trang /his-catalogs/districts vẫn tồn tại, vào bằng URL khi cần sync lại
      // 35 dòng đó (chúng là khoá bắt buộc để lấy phường/xã và để validate địa chỉ bệnh nhân).
      { name: "Phường/Xã", href: "/his-catalogs/wards" },
      { name: "Dân tộc", href: "/his-catalogs/nations" },
      { name: "Nghề nghiệp", href: "/his-catalogs/professions" },
    ],
  },

  // Cấu hình đồng bộ tự động (nightly) lên HIS - BE gate is_admin
  { id: "his-auto-sync", label: "Đồng bộ tự động HIS", icon: RefreshCw, href: "/his-auto-sync", superAdminOnly: true },

  // Tài khoản nội bộ & phân quyền — BE để /internal-accounts, /users, /roles,
  // /user-roles, /permissions dưới `verifyAdmin` (is_admin), không hỏi quyền nào.
  // Gate theo quyền ở đây sẽ cho nhân viên vào trang rồi nhận 403 ở mọi call.
  {
    id: "internal-accounts", label: "Tài khoản nội bộ", icon: LayoutGrid,
    superAdminOnly: true,
    children: [
      { name: "Người dùng", href: "/internal-accounts", superAdminOnly: true },
      { name: "Vai trò & quyền", href: "/roles", superAdminOnly: true },
    ],
  },

  // Nội dung - Ai cũng thấy
  {
    id: "content", label: "Nội dung", icon: BookOpen,
    children: [
      { name: "Tin tức", href: "/content/news" },
      { name: "Danh mục bài viết", href: "/content/categories" },
      { name: "Banner", href: "/content/banners" },
      { name: "Chính sách sử dụng", href: "/content/policies" },
    ],
  },

  // Quản lý bản cập nhật ứng dụng di động - chỉ dành cho super admin
  { id: "app-versions", label: "Bản cập nhật ứng dụng", icon: Smartphone, href: "/app-versions", superAdminOnly: true },

  // Thông báo - Ai cũng thấy
  { id: "notifications", label: "Thông báo", icon: Bell, href: "/notifications" },

  // Cài đặt - Ai cũng thấy
  { id: "settings", label: "Cài đặt", icon: Settings, href: "/settings" },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function isGroupActive(pathname: string, group: NavGroup): boolean {
  if (group.href) {
    if (group.href === "/") return pathname === "/";
    return pathname === group.href || pathname.startsWith(group.href + "/");
  }
  return (
    group.children?.some(
      (c) => pathname === c.href || pathname.startsWith(c.href + "/"),
    ) ?? false
  );
}

// ── AppSidebar ───────────────────────────────────────────────────────────────

export function AppSidebar() {
  const pathname = usePathname();
  const {
    hasPermission,
    hasRole,
    isSuperAdmin,
    isLoadingPermissions,
    permissionsError,
    refetchPermissions,
  } = usePermission();
  const [collapsed, setCollapsed] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Check access function. Super admin đi qua tất cả (qua `hasPermission` /
  // `hasRole`), nhưng `superAdminOnly` thì KHÔNG mã quyền nào mở được.
  const checkAccess = (group: NavGroup | NavChild): boolean => {
    if (group.superAdminOnly) return isSuperAdmin;
    if (group.permission) return hasPermission(group.permission);
    if (group.roles && group.roles.length > 0) {
      return group.roles.some((role) => hasRole(role));
    }
    return true;
  };

  // Filter visible groups
  const visibleGroups = NAV_GROUPS.filter((group) => checkAccess(group));

  // Filter children
  const getVisibleChildren = (children?: NavChild[]) => {
    if (!children) return [];
    return children.filter((child) => checkAccess(child));
  };

  // Toggle group expand/collapse
  const toggleGroup = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Initial expand - run once on mount
  useEffect(() => {
    // Find active group and expand it
    const activeGroup = NAV_GROUPS.find((g) => isGroupActive(pathname, g));
    if (activeGroup?.children) {
      setExpandedIds(new Set([activeGroup.id]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <aside
      className={cn(
        "sticky top-0 z-40 flex h-screen flex-col border-r border-border bg-white bg-cover bg-center bg-no-repeat transition-all duration-300",
        collapsed ? "w-16" : "w-64"
      )}
      style={{ backgroundImage: "url('/images/background_sidebar.png')" }}
    >
      {/* Header: logo + collapse toggle */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
        {/* Logo + text wrapped so toggle can stay outside */}
        <div
          className={cn(
            "flex items-center gap-3 min-w-0",
            collapsed ? "justify-center" : "flex-1 min-w-0"
          )}
        >
          <div className={`${collapsed ? "hidden" : "h-12 w-12"} relative shrink-0 overflow-hidden rounded-lg`}>
            <Image
              src="/assets/images/logo.png"
              alt="Van Hanh Hospital"
              fill
              className="object-contain"
            />
          </div>
          {!collapsed && (
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold text-primary-700 leading-tight truncate">Van Hanh</span>
              <span className="text-xs text-muted-foreground leading-tight truncate">Hospital</span>
            </div>
          )}
        </div>
        <button
          onClick={() => setCollapsed((p) => !p)}
          aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          {collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <ChevronLeft className="size-4" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-2 space-y-1 scrollbar-none"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {/* Chưa biết quyền → hiện skeleton, không hiện menu trống (tránh nháy
            "mất hết menu" rồi mới hiện lại khi /users/me/permissions trả về). */}
        {isLoadingPermissions ? (
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2">
              <Skeleton className="size-4 shrink-0 rounded" />
              {!collapsed && <Skeleton className="h-3 flex-1 rounded" />}
            </div>
          ))
        ) : permissionsError ? (
          /* Lỗi tải quyền → báo lỗi rõ ràng + cho thử lại. KHÔNG hiện menu rỗng
             (trông như "bạn không có quyền") và cũng không tin dữ liệu đã lưu. */
          <div className="px-2 py-3 text-center" role="alert">
            <TriangleAlert className="mx-auto size-5 text-destructive" />
            {!collapsed && (
              <>
                <p className="mt-2 text-xs font-medium text-foreground">
                  Không tải được quyền
                </p>
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                  Chưa xác định được quyền của bạn nên menu đang tạm ẩn.
                </p>
                <button
                  onClick={() => void refetchPermissions()}
                  className="mt-2 inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
                >
                  <RefreshCw className="size-3" />
                  Thử lại
                </button>
              </>
            )}
          </div>
        ) : (
          visibleGroups.map((group) => {
          const Icon = group.icon;
          const active = isGroupActive(pathname, group);
          const isExpanded = expandedIds.has(group.id);
          const visibleChildren = getVisibleChildren(group.children);

          // Neu co children nhung khong co child nao visible → an group luon
          if (group.children && visibleChildren.length === 0) {
            return null;
          }

          if (group.children) {
            return (
              <div key={group.id}>
                <button
                  onClick={() => toggleGroup(group.id)}
                  title={collapsed ? group.label : undefined}
                  className={cn(
                    "w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                    active
                      ? "bg-primary-50 text-primary-700"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    collapsed && "justify-center px-2"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-primary-600" : "text-muted-foreground"
                    )}
                  />
                  {!collapsed && (
                    <>
                      <span className="flex-1 truncate text-left">{group.label}</span>
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                          isExpanded && "rotate-180"
                        )}
                      />
                    </>
                  )}
                </button>

                {!collapsed && isExpanded && (
                  <div className="ml-7 mt-0.5 space-y-0.5">
                    {visibleChildren.map((child) => {
                      // Chỉ tính prefix-match khi không có child khác khớp cụ thể hơn
                      // (VD: /patients không được active khi đang ở /patients/appointment-bookings).
                      const matchesChild = (href: string) =>
                        pathname === href || pathname.startsWith(href + "/");
                      const childActive =
                        matchesChild(child.href) &&
                        !visibleChildren.some(
                          (other) =>
                            other.href !== child.href &&
                            other.href.startsWith(child.href + "/") &&
                            matchesChild(other.href)
                        );
                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          className={cn(
                            "block rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150",
                            childActive
                              ? "bg-primary-600 text-white shadow-sm"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          {child.name}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <Link
              key={group.id}
              href={group.href || "/"}
              title={collapsed ? group.label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                active
                  ? "bg-primary-50 text-primary-700"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                collapsed && "justify-center px-2"
              )}
            >
              <Icon
                className={cn(
                  "size-4 shrink-0",
                  active ? "text-primary-600" : "text-muted-foreground"
                )}
              />
              {!collapsed && <span className="truncate">{group.label}</span>}
            </Link>
          );
          })
        )}
      </nav>
    </aside>
  );
}
