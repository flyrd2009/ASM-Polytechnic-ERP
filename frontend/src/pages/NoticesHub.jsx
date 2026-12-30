import { lazy, Suspense, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";

const Notices = lazy(() => import("./Notices"));
const Messages = lazy(() => import("./Messages"));
const Complaints = lazy(() => import("./Complaints"));
const MyApprovals = lazy(() => import("./MyApprovals"));
const AdminApprovals = lazy(() => import("./admin/AdminApprovals"));

const TABS_BY_ROLE = {
  admin: [
    { id: "notices", label: "Notices" },
    { id: "messages", label: "Messages" },
    { id: "complaints", label: "Complaints" },
    { id: "requests", label: "Requests & Approvals" },
  ],
  faculty: [
    { id: "notices", label: "Notices" },
    { id: "messages", label: "Messages" },
    { id: "requests", label: "Requests" },
  ],
  accounts: [
    { id: "notices", label: "Notices" },
    { id: "requests", label: "Requests" },
  ],
  library: [
    { id: "notices", label: "Notices" },
    { id: "requests", label: "Requests" },
  ],
  parent: [
    { id: "notices", label: "Notices" },
    { id: "messages", label: "Messages" },
    { id: "complaints", label: "Complaints" },
    { id: "requests", label: "Requests" },
  ],
  student: [
    { id: "notices", label: "Notices" },
    { id: "complaints", label: "Complaints" },
    { id: "requests", label: "Requests" },
  ],
};

function TabLoader() {
  return (
    <div className="p-6 text-sm" style={{ color: "var(--text-muted)" }}>
      <div className="erp-card p-4 mb-4" data-role-chart="NoticesHub">
        <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "var(--text-muted)" }}>Activity Overview</p>
        {(() => {
          const rows = [];
          if (!rows.length) return <p className="text-xs" style={{ color: "var(--text-muted)" }}>Waiting for live records...</p>;
          const bucketSize = Math.max(1, Math.ceil(rows.length / 6));
          const pts = [];
          for (let i = 0; i < rows.length && pts.length < 6; i += bucketSize) {
            const slice = rows.slice(i, i + bucketSize);
            const numeric = slice
              .map((r) => Number(r?.marksObtained ?? r?.marks ?? r?.score ?? r?.amount ?? NaN))
              .filter((n) => Number.isFinite(n));
            const val = numeric.length
              ? Math.round(numeric.reduce((a, b) => a + b, 0) / numeric.length)
              : slice.length;
            pts.push({ label: `#${i + 1}`, value: val });
          }
          return <ErpTrendChart points={pts} />;
        })()}
      </div>
      Lo
ading...
    </div>
  );
}

export default function NoticesHub() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const { user } = useAuth() || {};
  const [searchParams, setSearchParams] = useSearchParams();

  const role = String(user?.role || "student").toLowerCase();
  const tabs = useMemo(() => TABS_BY_ROLE[role] || TABS_BY_ROLE.student, [role]);

  const requestedTab = String(searchParams.get("tab") || "notices").toLowerCase();
  const activeTab = tabs.some((t) => t.id === requestedTab) ? requestedTab : "notices";

  useEffect(() => {
    if (searchParams.get("tab") && activeTab !== requestedTab) {
      setSearchParams({}, { replace: true });
    }
  }, [activeTab, requestedTab, searchParams, setSearchParams]);

  function handleTabChange(tabId) {
    if (tabId === "notices") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: tabId }, { replace: true });
    }
  }

  function renderActivePanel() {
    switch (activeTab) {
      case "messages":
        return <Messages />;
      case "complaints":
        return <Complaints />;
      case "requests":
        return role === "admin" ? <AdminApprovals /> : <MyApprovals />;
      case "notices":
      default:
        return <Notices />;
    }
  }

  return (
    <div className="w-full">
      <div className="px-4 sm:px-6 pt-4 pb-1">
        <div
          className="erp-tabs inline-flex flex-wrap gap-1 p-1 rounded-xl"
          role="tablist"
          aria-label="Notices, messages, complaints, and requests"
          style={{
            background: "var(--glass-bg)",
            border: "1px solid var(--glass-border)",
          }}
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab.id)}
                className={`erp-tab ${isActive ? "active" : ""}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <Suspense fallback={<TabLoader />}>
        {renderActivePanel()}
      </Suspense>
    </div>
  );
}