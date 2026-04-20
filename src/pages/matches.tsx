import { useQuery } from "@tanstack/react-query";
import { useTeamStore } from "@/src/store/use-store";
import { formatIST, formatMonoNumber } from "@/src/lib/utils";
import { ExternalLink, Trash2, Lock } from "lucide-react";

export default function Matches() {
  const { teamId, activeDatasetId } = useTeamStore();

  const { data: matches, isLoading } = useQuery({
    queryKey: ["matches", teamId, activeDatasetId],
    queryFn: async () => {
      const qs = activeDatasetId ? `?datasetId=${activeDatasetId}` : "";
      const res = await fetch(`/api/teams/${teamId}/matches${qs}`);
      return res.json();
    },
    enabled: !!teamId,
  });

  if (isLoading) return <div className="font-sans text-sm animate-pulse text-muted">Loading Match Ledger...</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-sans font-bold tracking-tight">Match Ledger</h1>
          <p className="font-sans text-sm text-muted">Historical Combat Records</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-[10px] font-sans font-semibold uppercase tracking-wider text-muted mb-1">Total Records</p>
            <p className="font-sans font-bold text-2xl text-white">{matches?.length || 0}</p>
          </div>
        </div>
      </div>

      <div className="nexus-card p-0 overflow-hidden bg-white/5 border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.4)] backdrop-blur-xl">
        <div className="overflow-x-auto">
          <table className="nexus-table">
            <thead>
              <tr className="bg-black/40">
                <th className="font-sans text-xs font-semibold text-muted uppercase tracking-wider px-6 py-4">Timestamp</th>
                <th className="font-sans text-xs font-semibold text-muted uppercase tracking-wider px-6 py-4">Map</th>
                <th className="font-sans text-xs font-semibold text-muted uppercase tracking-wider px-6 py-4">Team Finishes</th>
                <th className="font-sans text-xs font-semibold text-muted uppercase tracking-wider px-6 py-4">Team Damage</th>
                <th className="text-right font-sans text-xs font-semibold text-muted uppercase tracking-wider px-6 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {matches?.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-16 opacity-40 font-sans text-sm italic">
                    No combat records found in the vault.
                  </td>
                </tr>
              ) : (
                matches?.map((match: any) => (
                  <tr key={match.id} className="hover:bg-white/5 transition-colors group">
                    <td className="font-sans text-sm px-6 py-4 text-muted">{formatIST(match.timestamp)}</td>
                    <td className="font-sans font-bold text-sm uppercase px-6 py-4">{match.map || "ERANGEL"}</td>
                    <td className="font-sans text-sm px-6 py-4 text-white font-medium">{match.totalFinishes}</td>
                    <td className="font-sans text-sm px-6 py-4 text-white font-medium">{formatMonoNumber(match.totalDamage, 0)}</td>
                    <td className="text-right px-6 py-4">
                      <div className="flex items-center justify-end gap-2 text-muted">
                        <button className="p-2 rounded-full hover:bg-[var(--color-chart-2)] hover:text-black transition-colors" title="View Screenshot">
                          <ExternalLink size={16} />
                        </button>
                        {role === "LEADER" && (
                          <button 
                            className="p-2 rounded-full hover:bg-red-500 hover:text-white transition-colors opacity-40 hover:opacity-100"
                            title="Delete Record (Locked after 24h)"
                          >
                            {/* Mock logic for lock */}
                            {Math.random() > 0.5 ? <Trash2 size={16} /> : <Lock size={16} className="opacity-40" />}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4 pt-8">
        <button className="px-5 py-2 rounded-full border border-white/10 font-sans text-xs font-medium text-muted opacity-40 cursor-not-allowed hidden sm:block">Previous</button>
        <span className="font-sans text-xs font-medium text-muted tracking-wider">Page <span className="text-white">1</span> of 1</span>
        <button className="px-5 py-2 rounded-full border border-white/10 font-sans text-xs font-medium text-muted opacity-40 cursor-not-allowed hidden sm:block">Next</button>
      </div>
    </div>
  );
}
