import SearchFilterBar from "../components/SearchFilterBar";
import ActiveSessionsCard from "../components/ActiveSessionsCard";
import ShareAccessCard from "../components/ShareAccessCard";
import { ErpTrendChart } from "../components/ErpCharts";
import { useRealtimeChartSync } from "../hoo
import { useRealtimeChartSync } from "../hooks/useRealtimeChartSync";
ks/useRealtimeChartSync";

export default function ActiveSessions() {
  useRealtimeChartSync(["*"], () => { window.dispatchEvent(new CustomEvent("erp:realtime-update", { detail: { entity: "*", action: "poll" } })); }, 15000);
  const [searchQuery, setSearchQuery] = useState("");
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="erp-card p-4 mb-4" data-role-chart="ActiveSessions">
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
      <SearchFilterBar value={searchQuery} onChange={setSearchQuery} placeholder="Search activesessions..." className="mb-3" />
      <div>
        <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
          Active Sessions &amp; Access
        </h1>
        <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
          Manage your signed-in devices, revoke sessions, or share time-limited access codes.
        </p>
      </div>

      <ActiveSessionsCard />
      <ShareAccessCard />
    </div>
  );
}