import { useQuery } from "@tanstack/react-query";
import { useTeamStore, useCompareStore } from "@/src/store/use-store";
import { useParams, useLocation } from "wouter";
import { formatMonoNumber, cn } from "@/src/lib/utils";
import { User, Activity, Target, Shield, Zap, ArrowLeft, BarChart2 } from "lucide-react";

export default function PlayerProfile() {
  const { id } = useParams<{ id: string }>();
  const { teamId, activeDatasetId } = useTeamStore();
  const [, setLocation] = useLocation();
  const startCompare = useCompareStore(state => state.startCompare);

  const { data: player, isLoading } = useQuery({
    queryKey: ["player", id, activeDatasetId],
    queryFn: async () => {
      // In a real app, we'd fetch specific player analytics
      const qs = activeDatasetId ? `?datasetId=${activeDatasetId}` : "";
      const res = await fetch(`/api/teams/${teamId}/analytics${qs}`);
      const data = await res.json();
      return data.roster.find((p: any) => p.id === id);
    },
    enabled: !!id && !!teamId,
  });

  if (isLoading) return <div className="font-sans text-sm animate-pulse text-muted">Retrieving Dossier...</div>;
  if (!player) return <div>Player not found</div>;

  const indices = [
    { label: "Damage Index", value: 85, color: "bg-[var(--color-chart-1)]" },
    { label: "Finish Index", value: 72, color: "bg-[var(--color-chart-2)]" },
    { label: "Survival Index", value: 94, color: "bg-[var(--color-chart-3)]" },
    { label: "Assist Index", value: 60, color: "bg-[var(--color-chart-4)]" },
  ];

  return (
    <div className="space-y-8">
      <button 
        onClick={() => window.history.back()}
        className="flex items-center gap-2 font-sans text-xs font-medium text-muted hover:text-white transition-colors"
      >
        <ArrowLeft size={14} />
        Return to Roster
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Dossier */}
        <div className="lg:col-span-2 space-y-8">
          <div className="nexus-card flex flex-col md:flex-row gap-8 items-center md:items-start relative overflow-hidden">
            <div className="w-32 h-32 rounded-full border-4 border-white/5 flex items-center justify-center bg-[var(--color-chart-2)]/10 text-[var(--color-chart-2)] shrink-0 shadow-[0_0_30px_var(--color-chart-2)]">
              <User size={48} />
            </div>
            <div className="flex-1 text-center md:text-left space-y-2 relative z-10">
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <h1 className="text-4xl font-sans font-bold tracking-tight">{player.name}</h1>
                <span className="px-3.5 py-1.5 bg-white/10 text-white rounded-full font-sans text-xs font-semibold tracking-wider uppercase self-center md:self-auto">
                  {player.role}
                </span>
              </div>
              <p className="font-sans text-xs text-muted">
                Active Since: 12 JAN 2026<span className="mx-2 text-white/20">|</span>UID: {player.id.toUpperCase()}
              </p>
              <div className="flex flex-wrap justify-center md:justify-start gap-4 pt-4">
                <button 
                  onClick={() => { startCompare(player); setLocation("/compare"); }}
                  className="nexus-button-primary"
                >
                  <BarChart2 size={16} />
                  Execute Compare
                </button>
                <button className="px-5 py-2.5 rounded-full border border-white/10 font-sans text-sm font-medium text-muted hover:bg-white/5 hover:text-white transition-colors">
                  Edit Profile
                </button>
              </div>
            </div>
            <div className="text-center md:text-right border-t md:border-t-0 md:border-l border-white/10 pt-8 md:pt-0 md:pl-8 w-full md:w-auto relative z-10">
              <p className="text-xs font-sans font-medium text-muted uppercase tracking-wider mb-2">Nexus Score</p>
              <p className="text-6xl font-sans font-bold tracking-tight text-[var(--color-chart-2)]">{formatMonoNumber(player.nexusScore)}</p>
              <p className="text-xs font-sans font-medium text-green-400 mt-2">+2.4% vs Last Era</p>
            </div>
          </div>

          {/* Performance Indices */}
          <div className="nexus-card space-y-6">
            <h3 className="font-sans text-sm font-semibold tracking-wider uppercase text-muted">Performance Indices</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {indices.map((idx, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between font-sans text-xs font-medium">
                    <span className="text-white">{idx.label}</span>
                    <span className="text-muted">{idx.value}</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className={cn("h-full transition-all duration-1000", idx.color)} style={{ width: `${idx.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Raw Averages */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Avg Damage", value: player.avgDmg, icon: Shield },
              { label: "Avg Finishes", value: player.avgFin, icon: Target },
              { label: "Avg Survival", value: player.avgSurv, icon: Activity },
              { label: "Avg Assists", value: player.avgAst, icon: Zap },
            ].map((stat, i) => (
              <div key={i} className="nexus-card bg-white/5 border-none text-center space-y-3 p-6 transition-colors hover:bg-white/10">
                <div className="w-8 h-8 mx-auto rounded-full bg-[var(--color-chart-2)]/10 flex items-center justify-center text-[var(--color-chart-2)]">
                  <stat.icon size={16} />
                </div>
                <p className="text-[10px] font-sans font-semibold uppercase tracking-wider text-muted">{stat.label}</p>
                <p className="text-2xl font-sans font-bold text-white">{formatMonoNumber(stat.value)}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-8">
          <div className="nexus-card space-y-6">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted">Known Aliases</h3>
            <div className="space-y-3">
              {["IGC_Ghost", "Ghost_Nexus", "xGHOSTx"].map((alias, i) => (
                <div key={i} className="p-4 rounded-xl bg-white/5 font-sans font-medium text-sm border-l-2 border-l-[var(--color-chart-2)] text-white">
                  {alias}
                </div>
              ))}
            </div>
          </div>

          <div className="nexus-card space-y-6">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted">Recent History</h3>
            <div className="space-y-4">
              {[1, 2, 3].map((_, i) => (
                <div key={i} className="flex items-center justify-between border-b border-white/10 pb-4 last:border-0 last:pb-0">
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-sans font-medium text-white">Match #{1024 - i}</span>
                    <span className="text-[10px] font-sans text-muted">14 MAR 2026</span>
                  </div>
                  <div className="text-right flex flex-col gap-1">
                    <span className="font-sans text-sm font-bold text-white">#4</span>
                    <p className="text-[10px] font-sans text-muted">Placement</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
