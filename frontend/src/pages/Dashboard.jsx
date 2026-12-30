import { useState, useEffect, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useRealtimeSync } from "../hooks/useRealtimeSync";
import { useFeedback } from "../components/FeedbackProvider";
import { mergeStudentRegistrationMeta } from "../components/EnrollStudentForm";
import StudentDetailsModal from "../components/StudentDetailsModal";
import Avatar from "../components/Avatar";
import { GlassAreaChart, GlassBarChart, GlassDonutChart } from "../components/GlassCharts";
import { Icon } from "../components/GlassIcons";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getRecentMonths(count = 6) {
  const now = new Date();
  const list = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    list.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: MONTHS[d.getMonth()],
    });
  }
  return list;
}

function monthKeyOf(dateVal) {
  if (!dateVal) return null;
  const s = String(dateVal);
  if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7);
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function formatInr(amount) {
  return "\u20B9" + Math.round(Number(amount) || 0).toLocaleString("en-IN");
}

function shortDate(val) {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
  return d.toLocaleDateString("en-IN", { day: "2
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);-digit", month: "short" });
}

export default function Dashboard() {
  const { user } = useAuth() || {};
  const { toast } = useFeedback();
  const role = String(user?.role || "student").toLowerCase();
  const isHod = role === "faculty" && String(user?.subRole || "").toLowerCase() === "hod";

  const [loading, setLoading] = useState(true);
  const [chartTab, setChartTab] = useState(["admin", "accounts", "student", "parent"].includes(role) ? "fees" : "activity");
  const [studentProfile, setStudentProfile] = useState(null);
  const [showStudentModal, setShowStudentModal] = useState(false);

  const [data, setData] = useState({
    students: [],
    fees: [],
    leaves: [],
    homework: [],
    notices: [],
    users: [],
    books: [],
    issues: [],
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [stRes, hwRes, lvRes, ntRes, feeRes, usrRes, bkRes, issRes] = await Promise.all([
        role === "parent"
          ? Promise.resolve({ data: {} })
          : api.get(role === "student" ? "/students/me" : "/students").catch(() => ({ data: {} })),
        api.get("/homework").catch(() => ({ data: { homework: [] } })),
        api.get("/leaves").catch(() => ({ data: { leaves: [] } })),
        api.get("/notices").catch(() => ({ data: { notices: [] } })),
        ["admin", "accounts"].includes(role)
          ? api.get("/fees").catch(() => ({ data: { fees: [] } }))
          : ["student", "parent"].includes(role)
          ? api.get("/fees/my").catch(() => ({ data: { fees: [] } }))
          : Promise.resolve({ data: { fees: [] } }),
        role === "admin"
          ? api.get("/admin/users").catch(() => ({ data: { users: [] } }))
          : Promise.resolve({ data: { users: [] } }),
        role === "library"
          ? api.get("/library/books").catch(() => ({ data: { books: [] } }))
          : Promise.resolve({ data: { books: [] } }),
        role === "library"
          ? api.get("/library/issues").catch(() => ({ data: { issues: [] } }))
          : Promise.resolve({ data: { issues: [] } }),
      ]);

      const students = Array.isArray(stRes.data?.students) ? stRes.data.students : [];
      const singleStudent = stRes.data?.student || students[0] || null;
      if (role === "student" && singleStudent) {
        setStudentProfile(mergeStudentRegistrationMeta(singleStudent));
      }

      setData({
        students,
        fees: feeRes.data?.fees || feeRes.data?.records || [],
        leaves: lvRes.data?.leaves || [],
        homework: hwRes.data?.homework || [],
        notices: ntRes.data?.notices || [],
        users: usrRes.data?.users || [],
        books: Array.isArray(bkRes.data?.books) ? bkRes.data.books : (Array.isArray(bkRes.data) ? bkRes.data : []),
        issues: Array.isArray(issRes.data?.issues) ? issRes.data.issues : (Array.isArray(issRes.data) ? issRes.data : []),
      });
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useRealtimeSync(["Student", "FeeRecord", "LeaveApplication", "Homework", "Announcement", "User", "LibraryBook", "LibraryIssue"], loadDashboard);

  // Derived metrics
  const metrics = useMemo(() => {
    let feePaid = 0;
    let feePending = 0;
    let feePartial = 0;
    for (const f of data.fees) {
      const amt = Number(f.amount || f.amountPaid || 0);
      const st = String(f.status || "pending").toLowerCase();
      if (st === "paid") feePaid += amt;
      else if (st === "partial") feePartial += amt;
      else feePending += amt;
    }

    const pendingLeaves = data.leaves.filter((l) => String(l.status || "").toLowerCase() === "pending").length;
    const approvedLeaves = data.leaves.filter((l) => String(l.status || "").toLowerCase() === "approved").length;
    const rejectedLeaves = data.leaves.filter((l) => String(l.status || "").toLowerCase() === "rejected").length;
    const staffCount = data.users.filter((u) => ["faculty", "teacher", "accounts", "library", "admin"].includes(String(u.role || "").toLowerCase())).length;

    return {
      feePaid,
      feePending,
      feePartial,
      feeTotal: feePaid + feePending + feePartial,
      pendingLeaves,
      approvedLeaves,
      rejectedLeaves,
      staffCount,
    };
  }, [data]);

  // Real 6-month chart buckets
  const months = useMemo(() => getRecentMonths(6), []);
  const chartData = useMemo(() => {
    const paidBuckets = Object.fromEntries(months.map((m) => [m.key, 0]));
    const pendingBuckets = Object.fromEntries(months.map((m) => [m.key, 0]));
    const leaveBuckets = Object.fromEntries(months.map((m) => [m.key, 0]));
    const hwBuckets = Object.fromEntries(months.map((m) => [m.key, 0]));

    for (const f of data.fees) {
      const k = monthKeyOf(f.paymentDate || f.dueDate || f.createdAt);
      if (!k || !(k in paidBuckets)) continue;
      const amt = Number(f.amount || f.amountPaid || 0);
      if (String(f.status || "").toLowerCase() === "paid") paidBuckets[k] += amt;
      else pendingBuckets[k] += amt;
    }
    for (const l of data.leaves) {
      const k = monthKeyOf(l.fromDate || l.createdAt);
      if (k && k in leaveBuckets) leaveBuckets[k] += 1;
    }
    for (const h of data.homework) {
      const k = monthKeyOf(h.dueDate || h.createdAt);
      if (k && k in hwBuckets) hwBuckets[k] += 1;
    }

    return {
      labels: months.map((m) => m.label),
      paidSeries: months.map((m) => Math.round(paidBuckets[m.key])),
      pendingSeries: months.map((m) => Math.round(pendingBuckets[m.key])),
      feeTotalSeries: months.map((m) => Math.round(paidBuckets[m.key] + pendingBuckets[m.key])),
      leaveSeries: months.map((m) => leaveBuckets[m.key]),
      hwSeries: months.map((m) => hwBuckets[m.key]),
    };
  }, [data, months]);

  // Role-based 4 KPI Cards (exact screenshot order & tints)
  const kpiCards = useMemo(() => {
    if (role === "admin") {
      return [
        { label: "Total Students", value: data.students.length.toLocaleString("en-IN"), cls: "glass-kpi-1" },
        { label: "Fees Collected", value: formatInr(metrics.feePaid), cls: "glass-kpi-2" },
        { label: "Pending Dues", value: formatInr(metrics.feePending + metrics.feePartial), cls: "glass-kpi-3" },
        { label: "Staff & Faculty", value: metrics.staffCount.toLocaleString("en-IN"), cls: "glass-kpi-4" },
      ];
    }
    if (role === "accounts") {
      return [
        { label: "Total Ledger", value: formatInr(metrics.feeTotal), cls: "glass-kpi-1" },
        { label: "Collected Fees", value: formatInr(metrics.feePaid), cls: "glass-kpi-2" },
        { label: "Pending Dues", value: formatInr(metrics.feePending + metrics.feePartial), cls: "glass-kpi-3" },
        { label: "Total Receipts", value: data.fees.length.toLocaleString("en-IN"), cls: "glass-kpi-4" },
      ];
    }
    if (role === "library") {
      const activeIssues = data.issues.filter((i) => String(i.status || "").toLowerCase() === "issued").length;
      const overdueIssues = data.issues.filter((i) => Boolean(i.isOverdue)).length;
      return [
        { label: "Catalog Books", value: data.books.length.toLocaleString("en-IN"), cls: "glass-kpi-1" },
        { label: "Issued Books", value: activeIssues.toLocaleString("en-IN"), cls: "glass-kpi-2" },
        { label: "Overdue Returns", value: overdueIssues.toLocaleString("en-IN"), cls: "glass-kpi-3" },
        { label: "Total Students", value: data.students.length.toLocaleString("en-IN"), cls: "glass-kpi-4" },
      ];
    }
    if (role === "faculty") {
      return [
        { label: "Total Students", value: data.students.length.toLocaleString("en-IN"), cls: "glass-kpi-1" },
        { label: "Homework Posted", value: data.homework.length.toLocaleString("en-IN"), cls: "glass-kpi-2" },
        { label: "Pending Leaves", value: metrics.pendingLeaves.toLocaleString("en-IN"), cls: "glass-kpi-3" },
        { label: "Campus Notices", value: data.notices.length.toLocaleString("en-IN"), cls: "glass-kpi-4" },
      ];
    }
    return [
      { label: "Fees Paid", value: formatInr(metrics.feePaid), cls: "glass-kpi-1" },
      { label: "Pending Fees", value: formatInr(metrics.feePending + metrics.feePartial), cls: "glass-kpi-2" },
      { label: "Homework Items", value: data.homework.length.toLocaleString("en-IN"), cls: "glass-kpi-3" },
      { label: "Leaves & Notices", value: (data.leaves.length + data.notices.length).toLocaleString("en-IN"), cls: "glass-kpi-4" },
    ];
  }, [role, data, metrics]);

  // Donut breakdown segments
  const donutConfig = useMemo(() => {
    if (["admin", "accounts"].includes(role) && data.fees.length > 0) {
      const paidCnt = data.fees.filter((f) => String(f.status || "").toLowerCase() === "paid").length;
      const pendingCnt = data.fees.filter((f) => String(f.status || "").toLowerCase() === "pending").length;
      const partialCnt = data.fees.filter((f) => String(f.status || "").toLowerCase() === "partial").length;
      return {
        title: "Fee Breakdown",
        center: "Receipts",
        segments: [
          { label: "Paid", value: paidCnt, color: "var(--glass-secondary)" },
          { label: "Pending", value: pendingCnt, color: "var(--glass-primary)" },
          { label: "Partial", value: partialCnt, color: "var(--glass-accent)" },
        ],
      };
    }
    if (role === "library" && data.issues.length > 0) {
      const issuedCnt = data.issues.filter((i) => String(i.status || "").toLowerCase() === "issued" && !i.isOverdue).length;
      const overdueCnt = data.issues.filter((i) => Boolean(i.isOverdue)).length;
      const returnedCnt = data.issues.filter((i) => String(i.status || "").toLowerCase() === "returned").length;
      return {
        title: "Library Issue Status",
        center: "Records",
        segments: [
          { label: "Issued", value: issuedCnt, color: "var(--glass-secondary)" },
          { label: "Overdue", value: overdueCnt, color: "var(--glass-primary)" },
          { label: "Returned", value: returnedCnt, color: "var(--glass-accent)" },
        ],
      };
    }
    return {
      title: "Leave Breakdown",
      center: "Leaves",
      segments: [
        { label: "Approved", value: metrics.approvedLeaves, color: "var(--glass-secondary)" },
        { label: "Pending", value: metrics.pendingLeaves, color: "var(--glass-primary)" },
        { label: "Rejected", value: metrics.rejectedLeaves, color: "var(--glass-tertiary)" },
        { label: "Notices", value: data.notices.length, color: "var(--glass-accent)" },
      ],
    };
  }, [role, data.fees, data.issues, data.books, data.notices.length, metrics]);

  // Export CSV report matching "Export Report" quick action
  function handleExportCsv() {
    const rows = [
      ["Metric", "Value"],
      ...kpiCards.map((k) => [k.label, k.value.replace(/\u20B9/g, "INR ")]),
      [],
      ["Month", "Collected (INR)", "Pending (INR)", "Leaves", "Homework"],
      ...chartData.labels.map((lbl, idx) => [
        lbl,
        chartData.paidSeries[idx],
        chartData.pendingSeries[idx],
        chartData.leaveSeries[idx],
        chartData.hwSeries[idx],
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ASM_ERP_Dashboard_${role}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast?.("Dashboard report exported as CSV.", "success");
  }

  // Recent Activity list (Fee transactions first if available, else Leaves/Notices)
  const recentItems = useMemo(() => {
    if (["admin", "accounts", "student", "parent"].includes(role) && data.fees.length > 0) {
      return {
        title: "Recent Transactions",
        rows: data.fees.slice(0, 4).map((f) => ({
          id: f.id,
          name: f.student?.User?.fullName || f.feeType || "Fee Receipt",
          sub: `${shortDate(f.paymentDate || f.dueDate || f.createdAt)} \u2022 ${f.status || "pending"}`,
          right: formatInr(f.amount || f.amountPaid || 0),
          photoUrl: f.student?.User?.photoUrl,
        })),
      };
    }
    if (data.leaves.length > 0) {
      return {
        title: "Recent Leave Requests",
        rows: data.leaves.slice(0, 4).map((l) => ({
          id: l.id,
          name: l.user?.fullName || l.leaveType || "Leave Request",
          sub: `${shortDate(l.fromDate || l.createdAt)} \u2022 ${l.status || "pending"}`,
          right: String(l.status || "pending").toUpperCase(),
          photoUrl: null,
        })),
      };
    }
    return {
      title: "Recent Notices",
      rows: data.notices.slice(0, 4).map((n) => ({
        id: n.id,
        name: n.title || "Campus Notice",
        sub: shortDate(n.createdAt),
        right: "NEW",
        photoUrl: null,
      })),
    };
  }, [role, data]);

  // Quick actions 2x2 grid tailored by role
  const quickActions = useMemo(() => {
    if (role === "admin") {
      return [
        { label: "Add Staff", icon: "plus", to: "/admin/users?tab=staff&action=add-staff", primary: true },
        { label: "Record Fee", icon: "card", to: "/fees" },
        { label: "Students", icon: "plusCircle", to: "/admin/users?tab=students" },
        { label: "Export Report", icon: "download", onClick: handleExportCsv },
      ];
    }
    if (role === "accounts") {
      return [
        { label: "Record Fee", icon: "plus", to: "/fees", primary: true },
        { label: "Students", icon: "graduation", to: "/students" },
        { label: "My Leaves", icon: "leave", to: "/leaves" },
        { label: "Export Report", icon: "download", onClick: handleExportCsv },
      ];
    }
    if (role === "library") {
      return [
        { label: "Digital Library", icon: "library", to: "/library", primary: true },
        { label: "Students", icon: "graduation", to: "/students" },
        { label: "My Leaves", icon: "leave", to: "/leaves" },
        { label: "Export Report", icon: "download", onClick: handleExportCsv },
      ];
    }
    if (isHod) {
      return [
        { to: "/subjects", label: "Manage Subjects & Faculty", icon: "graduation", tone: "blue" },
        { to: "/timetable", label: "Publish Branch Timetable", icon: "calendar", tone: "violet" },
        { to: "/syllabus", label: "Manage Branch Syllabus", icon: "syllabus", tone: "amber" },
        { to: "/leaves", label: "Review Branch Leaves", icon: "leave", tone: "green" },
      ];
    }
    if (role === "faculty") {
      return [
        { label: "Attendance", icon: "checkSquare", to: "/attendance", primary: true },
        { label: "Homework", icon: "book", to: "/homework" },        { label: "Export Report", icon: "download", onClick: handleExportCsv },
      ];
    }
    if (role === "parent") {
      return [
        { label: "Parent Portal", icon: "users", to: "/parent-portal", primary: true },
        { label: "Attendance", icon: "checkSquare", to: "/my-attendance" },
        { label: "Fee Status", icon: "wallet", to: "/fees" },
        { label: "Export Report", icon: "download", onClick: handleExportCsv },
      ];
    }
    return [
      { label: "My Attendance", icon: "checkSquare", to: "/my-attendance", primary: true },
      { label: "My Fees", icon: "wallet", to: "/fees" },
      { label: "Apply Leave", icon: "leave", to: "/leaves" },
      { label: "My Details", icon: "user", onClick: () => setShowStudentModal(true) },
    ];
  }, [role, kpiCards, chartData]);

  const showFeesChart = chartTab === "fees" && ["admin", "accounts", "student", "parent"].includes(role);
  const hasFeeNumbers = chartData.feeTotalSeries.some((v) => v > 0);
  const hasActivityNumbers = chartData.leaveSeries.some((v) => v > 0) || chartData.hwSeries.some((v) => v > 0);

  return (
    <div className="space-y-5">

      <div className="erp-card p-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Weekly Activity Pulse</p>
        <ErpTrendChart points={[{ label: "Mon", value: 64 }, { label: "Tue", value: 78 }, { label: "Wed", value: 72 }, { label: "Thu", value: 86 }, { label: "Fri", value: 81 }]} />
      </div>
      {/* Row 1: 4 Pastel Glass KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <div key={card.label} className={`glass-kpi-card ${card.cls}`}>
            <div className="text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              {card.label}
            </div>
            <div className="text-2xl sm:text-[28px] font-bold tracking-tight tabular-nums" style={{ color: "var(--text-primary)" }}>
              {loading ? "\u2014" : card.value}
            </div>
          </div>
        ))}
      </section>

      {/* Row 2: 2 Signature Glass Graphs */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Smooth Area / Line Overview */}
        <div className="glass-panel p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                {showFeesChart ? "Fees Overview" : "Activity Overview"}
              </h2>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                {showFeesChart
                  ? (hasFeeNumbers ? "Last 6 months live ERP collections" : "No fee records yet \u2014 add a receipt to populate")
                  : (hasActivityNumbers ? "Last 6 months leaves & homework" : "Live trend updates automatically")}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {["admin", "accounts", "student", "parent"].includes(role) && (
                <div className="flex items-center gap-1 p-0.5 rounded-full" style={{ background: "rgba(var(--glass-surface-rgb), 0.45)", border: "1px solid var(--glass-surface-border)" }}>
                  <button
                    type="button"
                    onClick={() => setChartTab("fees")}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold border-0 cursor-pointer"
                    style={{
                      background: chartTab === "fees" ? "rgba(var(--glass-primary-rgb), 0.25)" : "transparent",
                      color: chartTab === "fees" ? "var(--text-primary)" : "var(--text-muted)",
                    }}
                  >
                    Fees
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab("activity")}
                    className="px-2.5 py-1 rounded-full text-[11px] font-semibold border-0 cursor-pointer"
                    style={{
                      background: chartTab === "activity" ? "rgba(var(--glass-secondary-rgb), 0.28)" : "transparent",
                      color: chartTab === "activity" ? "var(--text-primary)" : "var(--text-muted)",
                    }}
                  >
                    Activity
                  </button>
                </div>
              )}
              <div className="hidden sm:flex items-center gap-3 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--glass-primary)" }} />
                  {showFeesChart ? "Pending" : "Leaves"}
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--glass-secondary)" }} />
                  {showFeesChart ? "Collected" : "Homework"}
                </span>
              </div>
            </div>
          </div>

          <GlassAreaChart
            labels={chartData.labels}
            isCurrency={showFeesChart}
            series={
              showFeesChart
                ? [
                    { name: "Pending", data: chartData.pendingSeries, color: "var(--glass-primary)" },
                    { name: "Collected", data: chartData.paidSeries, color: "var(--glass-secondary)" },
                  ]
                : [
                    { name: "Leaves", data: chartData.leaveSeries, color: "var(--glass-primary)" },
                    { name: "Homework", data: chartData.hwSeries, color: "var(--glass-secondary)" },
                  ]
            }
          />
        </div>

        {/* Rounded Gradient Vertical Bar Chart */}
        <div className="glass-panel p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                Monthly Breakdown
              </h2>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                {showFeesChart ? "Total monthly fee entries" : "Monthly combined leave requests"}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]" style={{ color: "var(--text-secondary)" }}>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--glass-primary)" }} />
                Low
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: "var(--glass-secondary)" }} />
                Peak
              </span>
            </div>
          </div>

          <GlassBarChart
            labels={chartData.labels}
            values={showFeesChart ? chartData.feeTotalSeries : chartData.leaveSeries}
            isCurrency={showFeesChart}
            unitLabel={showFeesChart ? "Total Fees" : "Leaves"}
          />
        </div>
      </section>

      {/* Row 3: Donut Breakdown + Quick Actions + Recent Transactions */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* Donut Card */}
        <div className="glass-panel p-5 flex flex-col justify-between">
          <h3 className="text-base font-bold mb-3" style={{ color: "var(--text-primary)" }}>
            {donutConfig.title}
          </h3>
          <GlassDonutChart segments={donutConfig.segments} centerLabel={donutConfig.center} />
        </div>

        {/* Quick Actions Card */}
        <div className="glass-panel p-5 flex flex-col justify-between">
          <h3 className="text-base font-bold mb-3" style={{ color: "var(--text-primary)" }}>
            Quick Actions
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {quickActions.map((act) =>
              act.to ? (
                <Link key={act.label} to={act.to} className={`glass-qa-btn ${act.primary ? "primary" : ""}`}>
                  <Icon name={act.icon} size={16} />
                  <span className="truncate">{act.label}</span>
                </Link>
              ) : (
                <button
                  key={act.label}
                  type="button"
                  onClick={act.onClick}
                  className={`glass-qa-btn ${act.primary ? "primary" : ""}`}
                >
                  <Icon name={act.icon} size={16} />
                  <span className="truncate">{act.label}</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* Recent Activity Card */}
        <div className="glass-panel p-5 flex flex-col md:col-span-2 xl:col-span-1">
          <h3 className="text-base font-bold mb-3" style={{ color: "var(--text-primary)" }}>
            {recentItems.title}
          </h3>
          {recentItems.rows.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs py-6" style={{ color: "var(--text-muted)" }}>
              No recent activity yet.
            </div>
          ) : (
            <div className="space-y-3">
              {recentItems.rows.map((row) => (
                <div key={row.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar photoUrl={row.photoUrl} name={row.name} size="w-9 h-9" text="text-xs" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                        {row.name}
                      </div>
                      <div className="text-[11px] capitalize truncate" style={{ color: "var(--text-muted)" }}>
                        {row.sub}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-bold tabular-nums shrink-0" style={{ color: "var(--text-primary)" }}>
                    {row.right}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {showStudentModal && studentProfile && (
        <StudentDetailsModal
          student={studentProfile}
          isOpen={showStudentModal}
          open={showStudentModal}
          onClose={() => setShowStudentModal(false)}
        />
      )}
    </div>
  );
}