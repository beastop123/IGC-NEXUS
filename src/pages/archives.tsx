import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTeamStore } from "@/src/store/use-store";
import { Archive, Download, FileText, Calendar, Power, PowerOff } from "lucide-react";
import { format } from "date-fns";

export default function Archives() {
  const { teamId, activeDatasetId, setActiveDataset } = useTeamStore();
  const queryClient = useQueryClient();

  const { data: datasets, isLoading } = useQuery({
    queryKey: ["datasets", teamId],
    queryFn: async () => {
      const res = await fetch(`/api/teams/${teamId}/datasets`);
      return res.json();
    },
    enabled: !!teamId,
  });

  const toggleStatus = async (dataset: any) => {
    const newStatus = dataset.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE";
    try {
      await fetch(`/api/teams/${teamId}/datasets/${dataset.id}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      
      // If we are deactivating the currently active view, we might want to switch the view
      if (newStatus === "ARCHIVED" && activeDatasetId === dataset.id) {
        setActiveDataset(null);
      }
      
      queryClient.invalidateQueries({ queryKey: ["datasets", teamId] });
      queryClient.invalidateQueries({ queryKey: ["analytics", teamId] });
    } catch (err) {
      console.error("Failed to update status", err);
    }
  };

  if (isLoading) {
    return <div className="font-sans text-sm animate-pulse text-muted">Retrieving Archives...</div>;
  }

  const activeDatasets = datasets?.filter((d: any) => d.status === "ACTIVE") || [];
  const archivedDatasets = datasets?.filter((d: any) => d.status === "ARCHIVED") || [];

  return (
    <div className="space-y-12">
      <div>
        <div className="space-y-1">
          <h1 className="text-3xl font-sans font-bold tracking-tight">Active Datasets</h1>
          <p className="font-sans text-sm text-muted">Datasets currently available for tracking</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          {activeDatasets.length === 0 && (
            <div className="nexus-card border border-dashed border-white/20 bg-transparent flex flex-col items-center justify-center p-8 text-muted md:col-span-2">
              <p className="font-sans text-xs font-semibold uppercase tracking-wider text-white">No Active Data</p>
              <p className="text-xs font-sans mt-2">Activate an archive to start tracking metrics.</p>
            </div>
          )}
          {activeDatasets.map((dataset: any) => (
            <div key={dataset.id} className="nexus-card group hover:bg-white/5 transition-all border-l-4 border-l-[var(--color-chart-2)]">
              <div className="flex items-start justify-between mb-6">
                <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-[var(--color-chart-2)] group-hover:bg-[var(--color-chart-2)]/10 group-hover:shadow-[0_0_20px_var(--color-chart-2)] transition-all">
                  <ActivityIndicator />
                </div>
                <button 
                  onClick={() => toggleStatus(dataset)}
                  className="flex items-center gap-2 font-sans text-xs font-semibold text-red-400 hover:text-white transition-colors bg-red-400/10 hover:bg-red-500/20 px-3 py-1.5 rounded-full"
                >
                  <PowerOff size={14} />
                  Deactivate
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-sans font-bold tracking-tight">{dataset.name}</h2>
                  <div className="flex items-center gap-2 text-muted mt-2">
                    <Calendar size={14} />
                    <span className="font-sans text-xs font-medium tracking-wider">
                      Created: {format(new Date(dataset.createdAt), "MMM d, yyyy")}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5">
                  <div>
                    <p className="text-[10px] font-sans font-semibold uppercase tracking-wider text-muted mb-1">Matches</p>
                    <p className="font-sans font-bold text-xl text-white">{dataset.matchesCount}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-sans font-semibold uppercase tracking-wider text-muted mb-1">Roster Size</p>
                    <p className="font-sans font-bold text-xl text-white">{dataset.playersCount}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="space-y-1">
          <h1 className="text-3xl font-sans font-bold tracking-tight">Era Archives</h1>
          <p className="font-sans text-sm text-muted">Historical Performance Snapshots</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
          {archivedDatasets.length === 0 && (
            <div className="nexus-card border border-dashed border-white/20 bg-transparent flex flex-col items-center justify-center p-12 text-muted md:col-span-2">
              <FileText size={48} strokeWidth={1} className="mb-4 opacity-50" />
              <p className="font-sans text-xs font-semibold uppercase tracking-wider text-white">No Archives Yet</p>
              <p className="text-xs font-sans mt-2">Reset stats from the dashboard to create an archive.</p>
            </div>
          )}
          {archivedDatasets.map((archive: any) => (
            <div key={archive.id} className="nexus-card group hover:bg-white/5 transition-all opacity-70 hover:opacity-100">
              <div className="flex items-start justify-between mb-6">
                <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-muted group-hover:text-white transition-all">
                  <Archive size={24} />
                </div>
                <button 
                  onClick={() => toggleStatus(archive)}
                  className="flex items-center gap-2 font-sans text-xs font-semibold text-white hover:text-[var(--color-chart-2)] transition-colors bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full"
                >
                  <Power size={14} />
                  Activate
                </button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <h2 className="text-xl font-sans font-bold tracking-tight">{archive.name}</h2>
                  <div className="flex items-center gap-2 text-muted mt-2">
                    <Calendar size={14} />
                    <span className="font-sans text-xs font-medium tracking-wider">
                      Created: {format(new Date(archive.createdAt), "MMM d, yyyy")}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/5">
                  <div>
                    <p className="text-[10px] font-sans font-semibold uppercase tracking-wider text-muted mb-1">Matches</p>
                    <p className="font-sans font-bold text-xl text-white">{archive.matchesCount}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-sans font-semibold uppercase tracking-wider text-muted mb-1">Roster Size</p>
                    <p className="font-sans font-bold text-xl text-white">{archive.playersCount}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const ActivityIndicator = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
  </svg>
);
