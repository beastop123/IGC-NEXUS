import React, { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useTeamStore } from "@/src/store/use-store";
import { auth } from "@/src/lib/firebase";
import { signOut } from "firebase/auth";
import { useQuery } from "@tanstack/react-query";
import { 
  LayoutDashboard, 
  Swords, 
  Upload, 
  Archive, 
  LogOut,
  Menu,
  X,
  Copy,
  Check,
  ChevronDown
} from "lucide-react";
import { cn } from "@/src/lib/utils";

export function Layout({ children }: { children: React.ReactNode }) {
  const { teamId, teamName, role, clearTeam, activeDatasetId, setActiveDataset } = useTeamStore();
  const [location, setLocation] = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showDatasetDropdown, setShowDatasetDropdown] = useState(false);

  const { data: datasets } = useQuery({
    queryKey: ["datasets", teamId],
    queryFn: async () => {
      const res = await fetch(`/api/teams/${teamId}/datasets`);
      return res.json();
    },
    enabled: !!teamId,
  });

  const activeDatasets = datasets?.filter((d: any) => d.status === "ACTIVE") || [];
  const activeDataset = activeDatasets.find((d: any) => d.id === activeDatasetId) || activeDatasets[0];

  useEffect(() => {
    if (activeDatasets.length > 0 && !activeDatasetId) {
      setActiveDataset(activeDatasets[0].id);
    }
  }, [activeDatasets, activeDatasetId, setActiveDataset]);

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/matches", label: "Matches", icon: Swords },
    { href: "/upload", label: "Upload", icon: Upload },
    { href: "/archives", label: "Archives", icon: Archive },
  ];

  const copyCode = () => {
    navigator.clipboard.writeText("TEAM-CODE-123"); // Mock code
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogout = async () => {
    await signOut(auth);
    clearTeam();
    setLocation("/login");
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background text-foreground">
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 bg-surface border-b border-white/5">
        <h1 className="font-sans font-bold tracking-tight text-xl">IGC Nexus</h1>
        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-white">
          {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-0 z-50 md:relative md:z-0 md:flex md:w-64 flex-col bg-surface border-r border-white/5 transition-transform duration-300 ease-in-out",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
      )}>
        <div className="p-6 border-b border-white/5 hidden md:block">
          <h1 className="font-sans font-bold tracking-tight text-2xl flex items-center gap-2">
            <span className="text-[var(--color-chart-2)]">IGC</span>
            <span>Nexus</span>
          </h1>
          <p className="text-xs text-muted mt-2">Operational Intelligence</p>
        </div>

        {/* Dataset Context Switcher */}
        {activeDatasets.length > 0 && (
          <div className="px-4 py-4 border-b border-white/5 relative">
            <p className="text-[10px] font-sans font-semibold uppercase tracking-wider text-muted mb-2 px-2">Active Data View</p>
            <button 
              onClick={() => setShowDatasetDropdown(!showDatasetDropdown)}
              className="w-full flex items-center justify-between bg-white/5 hover:bg-white/10 px-3 py-2 rounded-xl transition-colors font-sans text-sm text-left"
            >
              <span className="truncate">{activeDataset?.name || "Select Data"}</span>
              <ChevronDown size={14} className={cn("text-muted transition-transform", showDatasetDropdown && "rotate-180")} />
            </button>

            {showDatasetDropdown && (
              <div className="absolute top-full left-4 right-4 mt-1 bg-surface border border-white/10 rounded-xl shadow-[0_0_20px_rgba(0,0,0,0.5)] z-50 overflow-hidden">
                {activeDatasets.map((d: any) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      setActiveDataset(d.id);
                      setShowDatasetDropdown(false);
                    }}
                    className={cn(
                      "w-full text-left px-4 py-2.5 font-sans text-xs transition-colors",
                      activeDatasetId === d.id ? "bg-[var(--color-chart-2)]/10 text-[var(--color-chart-2)] font-semibold" : "text-muted hover:bg-white/5 hover:text-white"
                    )}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <Link 
              key={item.href} 
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-4 py-3 font-sans text-sm font-medium rounded-xl transition-all",
                location === item.href 
                  ? "bg-white/10 text-white" 
                  : "text-muted hover:bg-white/5 hover:text-white"
              )} 
              onClick={() => setIsSidebarOpen(false)}
            >
              <item.icon size={18} />
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-white/5 space-y-4">
          <div className="p-4 bg-white/5 rounded-2xl space-y-2 border border-white/5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted font-medium">Team Code</span>
              <button onClick={copyCode} className="text-muted hover:text-white transition-colors">
                {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
              </button>
            </div>
            <p className="font-mono text-sm text-white">IGC-8822-X</p>
          </div>

          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 font-sans text-sm font-medium rounded-xl text-red-400 hover:bg-red-400/10 transition-colors"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-surface/50 backdrop-blur-md border-b border-white/5 flex items-center justify-between px-8 hidden md:flex sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <h2 className="font-sans font-semibold text-sm">{teamName}</h2>
            <span className="px-2.5 py-1 bg-white/10 text-white rounded-full font-sans text-[10px] uppercase font-bold tracking-widest leading-none">
              {role}
            </span>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[var(--color-chart-2)] shadow-[0_0_8px_var(--color-chart-2)]"></div>
              <p className="text-xs font-medium text-muted">System Online</p>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-7xl mx-auto space-y-8">
            {children}
          </div>
        </div>
      </main>

      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  );
}
