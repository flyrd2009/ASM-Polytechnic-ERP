import SearchFilterBar from "../components/SearchFilterBar";
import ActiveSessionsCard from "../components/ActiveSessionsCard";
import ShareAccessCard from "../components/ShareAccessCard";

export default function ActiveSessions() {
  const [searchQuery, setSearchQuery] = useState("");
  return (
    <div className="space-y-6 max-w-4xl mx-auto">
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