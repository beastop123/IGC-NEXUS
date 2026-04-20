import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTeamStore, Player } from "@/src/store/use-store";
import { NexusGraph } from "@/src/components/nexus-graph";
import { formatMonoNumber, cn } from "@/src/lib/utils";
import { TrendingUp, Shield, Activity, ChevronRight, Zap, Download, RefreshCcw } from "lucide-react";
import { Link } from "wouter";

export default function Dashboard() {
  const { teamId, activeDatasetId, setActiveDataset } = useTeamStore();
  const queryClient = useQueryClient();

  const { data: analytics, isLoading, refetch } = useQuery({
    queryKey: ["analytics", teamId, activeDatasetId],
    queryFn: async () => {
      const qs = activeDatasetId ? `?datasetId=${activeDatasetId}` : "";
      const res = await fetch(`/api/teams/${teamId}/analytics${qs}`);
      return res.json();
    },
    enabled: !!teamId,
  });

  const handleResetStats = async () => {
    if (!activeDatasetId) return;
    if (!confirm("Are you sure you want to archive the current stats and start fresh?")) return;

    try {
      // Archive current
      await fetch(`/api/teams/${teamId}/datasets/${activeDatasetId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ARCHIVED" })
      });
      // Create new
      const res = await fetch(`/api/teams/${teamId}/datasets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `Era ${new Date().toLocaleDateString()}` })
      });
      const newDataset = await res.json();
      setActiveDataset(newDataset.id);
      
      // Invalidate queries so that sidebar gets updated datasets list and analytics reloads
      queryClient.invalidateQueries({ queryKey: ["datasets", teamId] });
      queryClient.invalidateQueries({ queryKey: ["analytics", teamId] });
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportCSV = () => {
    if (!analytics || !analytics.roster) return;
    const headers = ["Player Name", "Role", "Nexus Score", "Avg Finishes", "Avg Damage", "Avg Survival", "Avg Assists", "Matches Played"];
    const rows = analytics.roster.map((p: Player) => [
      p.name,
      p.role,
      p.nexusScore?.toFixed(2) || "0",
      p.avgFin?.toFixed(2) || "0",
      p.avgDmg?.toFixed(2) || "0",
      p.avgSurv?.toFixed(2) || "0",
      p.avgAst?.toFixed(2) || "0",
      p.matchesPlayed || "0"
    ]);

    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `nexus_roster_export.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const seedBots = async () => {
    try {
      await fetch(`/api/teams/${teamId}/seed`, { method: "POST" });
      refetch();
      alert("6 test bots have been deployed to your roster.");
    } catch (err) {
      console.error(err);
    }
  };

  if (isLoading) return <div className="font-sans text-sm animate-pulse text-muted">Synchronizing Data...</div>;

  const stats = [
    { label: "Total Matches", value: analytics?.matches || 0, icon: Activity },
    { label: "Avg Damage", value: formatMonoNumber(analytics?.avgDamage, 0), icon: Shield },
    { label: "Avg Finishes", value: formatMonoNumber(analytics?.avgFinishes), icon: TrendingUp },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-sans font-bold tracking-tight">Command Center</h1>
          <p className="font-sans text-sm text-muted">Operational Overview</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={seedBots}
            className="nexus-button"
          >
            <Zap size={16} />
            Seed Test Roster
          </button>
          <button 
            onClick={handleResetStats}
            className="flex items-center gap-2 px-6 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl font-sans text-xs font-bold uppercase tracking-wider transition-all border border-red-500/20 hover:shadow-[0_0_20px_rgba(239,68,68,0.2)]"
          >
            <RefreshCcw size={16} />
            Reset Stats
          </button>
        </div>
      </div>

      {/* Stats Header */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="nexus-card flex flex-col justify-between group hover:border-white/10 transition-colors relative overflow-hidden">
            <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity">
              <stat.icon size={64} />
            </div>
            <div className="flex items-center justify-between mb-8">
              <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-[var(--color-chart-2)]">
                <stat.icon size={20} />
              </div>
              <span className="text-xs font-sans font-medium text-muted uppercase tracking-wider">Metric 0{i+1}</span>
            </div>
            <div>
              <p className="text-sm font-sans font-medium text-muted mb-1">{stat.label}</p>
              <p className="text-4xl font-sans font-bold tracking-tight">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Nexus Graph Section */}
      <NexusGraph history={analytics?.history || []} players={analytics?.roster || []} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Roster Table */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-sans text-lg font-bold tracking-tight">Active Roster</h2>
            <button 
              onClick={handleExportCSV}
              className="text-sm font-medium text-[var(--color-chart-2)] hover:text-white transition-colors flex items-center gap-1"
            >
              <Download size={14} />
              Export CSV
            </button>
          </div>
          
          <div className="nexus-card p-0 overflow-hidden">
            <table className="nexus-table">
              <thead>
                <tr>
                  <th>Player</th>
                  <th>Nexus Score</th>
                  <th>Finishes</th>
                  <th>Damage</th>
                  <th>Survival</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {analytics?.roster?.map((player: Player) => (
                  <tr key={player.id} className="hover:bg-white/5 transition-colors group">
                    <td>
                      <div className="flex flex-col">
                        <span className="font-semibold text-white">{player.name}</span>
                        <span className="text-[10px] font-sans uppercase tracking-wider text-muted mt-0.5">{player.role}</span>
                      </div>
                    </td>
                    <td className="font-mono font-bold">{formatMonoNumber(player.nexusScore)}</td>
                    <td className="font-mono opacity-60">{formatMonoNumber(player.avgFin)}</td>
                    <td className="font-mono opacity-60">{formatMonoNumber(player.avgDmg, 0)}</td>
                    <td className="font-mono opacity-60">{formatMonoNumber(player.avgSurv, 0)}s</td>
                    <td className="text-right">
                      <Link 
                        href={`/players/${player.id}`}
                        className="inline-flex items-center justify-center w-8 h-8 hover:bg-accent hover:text-surface transition-all"
                      >
                        <ChevronRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="nexus-card space-y-6">
            <h3 className="font-sans text-sm font-semibold text-muted uppercase tracking-wider">Weight Parameters</h3>
            <div className="space-y-5">
              {[
                { label: "Finishes", weight: 40, color: "bg-[var(--color-chart-2)]" },
                { label: "Survival", weight: 30, color: "bg-[var(--color-chart-3)]" },
                { label: "Damage", weight: 20, color: "bg-[var(--color-chart-1)]" },
                { label: "Assists", weight: 10, color: "bg-[var(--color-chart-4)]" },
              ].map((w, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between text-xs font-sans font-medium">
                    <span className="text-white">{w.label}</span>
                    <span className="text-muted">{w.weight}%</span>
                  </div>
                  <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full", w.color)} style={{ width: `${w.weight}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-4 mt-6 border-t border-white/5">
              <p className="text-[10px] font-sans text-muted leading-relaxed">
                Nexus Score is calculated using multiple variable indices combined into a unified metric.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
