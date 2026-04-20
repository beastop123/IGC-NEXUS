import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTeamStore, useCompareStore, Player } from "@/src/store/use-store";
import { Redirect } from "wouter";
import { Shield, Target, Activity, Zap, ArrowLeft, BarChart2, Scale, Users } from "lucide-react";
import { formatMonoNumber, cn } from "@/src/lib/utils";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";

export default function Compare() {
  const { teamId, activeDatasetId } = useTeamStore();
  const { basePlayer, targetPlayerId, startCompare, setTarget, cancelCompare } = useCompareStore();
  
  const { data: analytics, isLoading } = useQuery({
    queryKey: ["analytics", teamId, activeDatasetId],
    queryFn: async () => {
      const qs = activeDatasetId ? `?datasetId=${activeDatasetId}` : "";
      const res = await fetch(`/api/teams/${teamId}/analytics${qs}`);
      return res.json();
    },
    enabled: !!teamId,
  });

  const roster: Player[] = analytics?.roster || [];
  const targetPlayerRaw = useMemo(() => roster.find(p => p.id === targetPlayerId), [roster, targetPlayerId]);

  // Head-to-Head calculations
  const { activeBasePlayer, activeTargetPlayer, commonMatchCount } = useMemo(() => {
    let bPlayer = basePlayer ? { ...basePlayer } : undefined;
    let tPlayer = targetPlayerRaw ? { ...targetPlayerRaw } : undefined;
    let commonMatchesCount = 0;

    if (bPlayer && tPlayer && analytics?.history) {
      const commonMatches = analytics.history
        .flatMap((h: any) => h.matches)
        .filter((m: any) => {
          const baseIn = m.playerStats.some((ps: any) => ps.playerId === bPlayer!.id && ps.played);
          const targetIn = m.playerStats.some((ps: any) => ps.playerId === tPlayer!.id && ps.played);
          return baseIn && targetIn;
        });

      if (commonMatches.length > 0) {
        commonMatchesCount = commonMatches.length;
        
        const calcStats = (playerId: string) => {
          const totalDmg = commonMatches.reduce((acc: number, m: any) => acc + (m.playerStats.find((ps: any) => ps.playerId === playerId)?.damage || 0), 0);
          const totalFin = commonMatches.reduce((acc: number, m: any) => acc + (m.playerStats.find((ps: any) => ps.playerId === playerId)?.finishes || 0), 0);
          const totalSurv = commonMatches.reduce((acc: number, m: any) => acc + (m.playerStats.find((ps: any) => ps.playerId === playerId)?.survival || 0), 0);
          const totalAst = commonMatches.reduce((acc: number, m: any) => acc + (m.playerStats.find((ps: any) => ps.playerId === playerId)?.assists || 0), 0);
          
          const avgDmg = totalDmg / commonMatchesCount;
          const avgFin = totalFin / commonMatchesCount;
          const avgSurv = totalSurv / commonMatchesCount;
          const avgAst = totalAst / commonMatchesCount;
          
          const DI = Math.min(100, (avgDmg / 500) * 100);
          const FI = Math.min(100, (avgFin / 4) * 100);
          const SI = Math.min(100, (avgSurv / 1350) * 100);
          const AI = Math.min(100, (avgAst / 3) * 100);
          const nexusScore = (0.4 * FI) + (0.3 * SI) + (0.2 * DI) + (0.1 * AI);
          
          return { avgDmg, avgFin, avgSurv, avgAst, nexusScore, matchesPlayed: commonMatchesCount };
        };

        const bStats = calcStats(bPlayer.id);
        const tStats = calcStats(tPlayer.id);

        bPlayer = { ...bPlayer, ...bStats };
        tPlayer = { ...tPlayer, ...tStats };
      } else {
        const bStats = { avgDmg: 0, avgFin: 0, avgSurv: 0, avgAst: 0, nexusScore: 0, matchesPlayed: 0 };
        const tStats = { avgDmg: 0, avgFin: 0, avgSurv: 0, avgAst: 0, nexusScore: 0, matchesPlayed: 0 };
        bPlayer = { ...bPlayer, ...bStats };
        tPlayer = { ...tPlayer, ...tStats };
      }
    }

    return { activeBasePlayer: bPlayer, activeTargetPlayer: tPlayer, commonMatchCount: commonMatchesCount };
  }, [basePlayer, targetPlayerRaw, analytics]);

  if (isLoading) return <div className="font-sans text-sm animate-pulse text-muted">Preparing Comparison...</div>;

  const compareData = [
    {
      metric: "Nexus Score",
      [activeBasePlayer?.name || "Player 1"]: activeBasePlayer?.nexusScore || 0,
      [activeTargetPlayer?.name || "Player 2"]: activeTargetPlayer?.nexusScore || 0,
    },
    {
      metric: "Avg Finishes",
      [activeBasePlayer?.name || "Player 1"]: activeBasePlayer?.avgFin || 0,
      [activeTargetPlayer?.name || "Player 2"]: activeTargetPlayer?.avgFin || 0,
    },
    {
      metric: "Avg Damage",
      [activeBasePlayer?.name || "Player 1"]: activeBasePlayer?.avgDmg || 0,
      [activeTargetPlayer?.name || "Player 2"]: activeTargetPlayer?.avgDmg || 0,
    },
    {
      metric: "Avg Survival",
      [activeBasePlayer?.name || "Player 1"]: activeBasePlayer?.avgSurv || 0,
      [activeTargetPlayer?.name || "Player 2"]: activeTargetPlayer?.avgSurv || 0,
    },
    {
      metric: "Avg Assists",
      [activeBasePlayer?.name || "Player 1"]: activeBasePlayer?.avgAst || 0,
      [activeTargetPlayer?.name || "Player 2"]: activeTargetPlayer?.avgAst || 0,
    }
  ];

  // Normalized data for radar chart to visualize skill shape (using max values relative to roster)
  const maxDmg = Math.max(...roster.map(p => p.avgDmg || 0), 1);
  const maxFin = Math.max(...roster.map(p => p.avgFin || 0), 1);
  const maxSurv = Math.max(...roster.map(p => p.avgSurv || 0), 1);
  const maxAst = Math.max(...roster.map(p => p.avgAst || 0), 1);
  const maxNexus = Math.max(...roster.map(p => p.nexusScore || 0), 1);

  const radarData = [
    { subject: "Finishes", [activeBasePlayer?.name || "Player 1"]: ((activeBasePlayer?.avgFin || 0) / maxFin) * 100, [activeTargetPlayer?.name || "Player 2"]: ((activeTargetPlayer?.avgFin || 0) / maxFin) * 100 },
    { subject: "Damage", [activeBasePlayer?.name || "Player 1"]: ((activeBasePlayer?.avgDmg || 0) / maxDmg) * 100, [activeTargetPlayer?.name || "Player 2"]: ((activeTargetPlayer?.avgDmg || 0) / maxDmg) * 100 },
    { subject: "Survival", [activeBasePlayer?.name || "Player 1"]: ((activeBasePlayer?.avgSurv || 0) / maxSurv) * 100, [activeTargetPlayer?.name || "Player 2"]: ((activeTargetPlayer?.avgSurv || 0) / maxSurv) * 100 },
    { subject: "Assists", [activeBasePlayer?.name || "Player 1"]: ((activeBasePlayer?.avgAst || 0) / maxAst) * 100, [activeTargetPlayer?.name || "Player 2"]: ((activeTargetPlayer?.avgAst || 0) / maxAst) * 100 },
    { subject: "Nexus", [activeBasePlayer?.name || "Player 1"]: ((activeBasePlayer?.nexusScore || 0) / maxNexus) * 100, [activeTargetPlayer?.name || "Player 2"]: ((activeTargetPlayer?.nexusScore || 0) / maxNexus) * 100 },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <button 
            onClick={() => { cancelCompare(); window.history.back(); }}
            className="flex items-center gap-2 font-sans text-xs font-semibold text-muted hover:text-white transition-colors mb-4"
          >
            <ArrowLeft size={14} />
            Back
          </button>
          <h1 className="text-3xl font-sans font-bold tracking-tight flex items-center gap-3">
            <Scale size={28} className="text-[var(--color-chart-2)]" />
            Player Compare
          </h1>
          <p className="font-sans text-sm text-muted">Side-by-side Analysis</p>
        </div>

        {activeBasePlayer && activeTargetPlayer && (
          <div className="flex items-center gap-3 bg-[var(--color-chart-2)]/10 text-[var(--color-chart-2)] px-4 py-2.5 rounded-full border border-[var(--color-chart-2)]/20 shadow-[0_0_15px_rgba(46,213,115,0.15)]">
            <Users size={16} />
            <span className="font-sans text-xs font-bold uppercase tracking-wider">
              {commonMatchCount} Mutual Match{commonMatchCount !== 1 ? 'es' : ''}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Base Player Profile */}
        <div className="nexus-card flex flex-col items-center p-8 space-y-4 border-t-4 border-t-[var(--color-chart-1)] relative min-h-[300px]">
          {!activeBasePlayer ? (
            <div className="flex flex-col items-center justify-center h-full w-full space-y-6">
              <div className="w-24 h-24 rounded-full flex items-center justify-center bg-white/5 text-[var(--color-chart-1)]/50">
                <BarChart2 size={32} />
              </div>
              <p className="font-sans text-xs font-semibold text-muted tracking-wider uppercase">Select Primary Player</p>
              <select 
                className="nexus-input appearance-none cursor-pointer text-center max-w-xs"
                onChange={(e) => {
                  const p = roster.find(player => player.id === e.target.value);
                  if (p) startCompare(p);
                }}
                value={basePlayer?.id || ""}
              >
                <option value="" disabled>-- SELECT PLAYER --</option>
                {roster.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <button 
                onClick={() => cancelCompare()}
                className="absolute top-6 right-6 font-sans text-xs font-medium text-muted hover:text-white transition-colors"
              >
                Change
              </button>
              <div className="w-24 h-24 rounded-full flex items-center justify-center bg-[var(--color-chart-1)]/10 text-[var(--color-chart-1)] shadow-[0_0_20px_var(--color-chart-1)] mb-4">
                <span className="text-4xl font-sans font-bold">{activeBasePlayer.name.charAt(0)}</span>
              </div>
              <h2 className="text-2xl font-sans font-bold tracking-tight">{activeBasePlayer.name}</h2>
              <span className="px-3.5 py-1.5 rounded-full bg-white/10 text-white font-sans text-xs font-semibold tracking-wider uppercase">
                {activeBasePlayer.role}
              </span>
              <div className="grid grid-cols-2 gap-4 w-full mt-6">
                <div className="text-center p-4 bg-white/5 rounded-xl">
                  <p className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider mb-1">Nexus Score</p>
                  <p className="font-sans font-bold text-2xl text-white">{formatMonoNumber(activeBasePlayer.nexusScore)}</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-xl">
                  <p className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider mb-1">
                    {activeTargetPlayer ? "Mutual Matches" : "Matches"}
                  </p>
                  <p className="font-sans font-bold text-2xl text-white">{activeBasePlayer.matchesPlayed || analytics?.matches || 0}</p>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Target Player Profile */}
        <div className="nexus-card flex flex-col items-center p-8 space-y-4 border-t-4 border-t-[var(--color-chart-3)] relative min-h-[300px]">
          {!activeTargetPlayer ? (
            <div className="flex flex-col items-center justify-center h-full w-full space-y-6">
              <div className="w-24 h-24 rounded-full flex items-center justify-center bg-white/5 text-[var(--color-chart-3)]/50">
                <BarChart2 size={32} />
              </div>
              <p className="font-sans text-xs font-semibold text-muted tracking-wider uppercase">Select Target for Compare</p>
              <select 
                className="nexus-input appearance-none cursor-pointer text-center max-w-xs"
                onChange={(e) => setTarget(e.target.value)}
                value={targetPlayerId || ""}
                disabled={!activeBasePlayer}
              >
                <option value="" disabled>-- SELECT PLAYER --</option>
                {roster.filter(p => p.id !== activeBasePlayer?.id).map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <button 
                onClick={() => setTarget("")}
                className="absolute top-6 right-6 font-sans text-xs font-medium text-muted hover:text-white transition-colors"
              >
                Change
              </button>
              <div className="w-24 h-24 rounded-full flex items-center justify-center bg-[var(--color-chart-3)]/10 text-[var(--color-chart-3)] shadow-[0_0_20px_var(--color-chart-3)] mb-4">
                <span className="text-4xl font-sans font-bold">{activeTargetPlayer.name.charAt(0)}</span>
              </div>
              <h2 className="text-2xl font-sans font-bold tracking-tight">{activeTargetPlayer.name}</h2>
              <span className="px-3.5 py-1.5 rounded-full bg-white/10 text-white font-sans text-xs font-semibold tracking-wider uppercase">
                {activeTargetPlayer.role}
              </span>
              <div className="grid grid-cols-2 gap-4 w-full mt-6">
                <div className="text-center p-4 bg-white/5 rounded-xl">
                  <p className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider mb-1">Nexus Score</p>
                  <p className="font-sans font-bold text-2xl text-white">{formatMonoNumber(activeTargetPlayer.nexusScore)}</p>
                </div>
                <div className="text-center p-4 bg-white/5 rounded-xl">
                  <p className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider mb-1">Mutual Matches</p>
                  <p className="font-sans font-bold text-2xl text-white">{activeTargetPlayer.matchesPlayed || analytics?.matches || 0}</p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {activeBasePlayer && activeTargetPlayer && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Radar Chart for Performance Shape */}
          <div className="nexus-card flex flex-col h-[400px]">
             <h3 className="font-sans text-xs font-semibold text-muted uppercase tracking-wider mb-6">Performance Shape (Normalized)</h3>
             <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.1)" strokeDasharray="3 3" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'Inter' }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#1c1c20', 
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '8px',
                    fontFamily: 'Inter',
                    fontSize: '12px',
                    color: '#fafafa',
                    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.5)'
                  }}
                  itemStyle={{ color: '#fafafa' }}
                  formatter={(value: number) => [`${value.toFixed(1)}%`, 'Index']}
                />
                <Legend 
                  iconType="circle"
                  wrapperStyle={{ 
                    fontFamily: 'Inter',
                    fontSize: '11px',
                    fontWeight: 500,
                    color: '#a1a1aa'
                  }}
                />
                <Radar name={activeBasePlayer.name} dataKey={activeBasePlayer.name} stroke="var(--color-chart-1)" fill="var(--color-chart-1)" fillOpacity={0.3} />
                <Radar name={activeTargetPlayer.name} dataKey={activeTargetPlayer.name} stroke="var(--color-chart-3)" fill="var(--color-chart-3)" fillOpacity={0.3} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Bar Chart Details */}
          <div className="nexus-card flex flex-col h-[400px]">
            <h3 className="font-sans text-xs font-semibold text-muted uppercase tracking-wider mb-6">Raw Metric Comparison</h3>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={compareData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="rgba(255,255,255,0.05)" />
                <XAxis type="number" tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'Inter' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} />
                <YAxis dataKey="metric" type="category" tick={{ fill: '#a1a1aa', fontSize: 10, fontFamily: 'Inter' }} axisLine={{ stroke: 'rgba(255,255,255,0.1)' }} tickLine={false} width={100} />
                <Tooltip 
                  cursor={{fill: 'rgba(255,255,255,0.03)'}}
                  contentStyle={{ 
                    backgroundColor: '#1c1c20', 
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '8px',
                    fontFamily: 'Inter',
                    fontSize: '12px',
                    color: '#fafafa',
                    boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.5)'
                  }}
                  itemStyle={{ color: '#fafafa' }}
                  formatter={(value: number) => formatMonoNumber(value, 2)}
                />
                <Legend 
                  iconType="circle"
                  wrapperStyle={{ 
                    fontFamily: 'Inter',
                    fontSize: '11px',
                    fontWeight: 500,
                    color: '#a1a1aa'
                  }}
                />
                <Bar dataKey={activeBasePlayer.name} fill="var(--color-chart-1)" radius={[0, 4, 4, 0]} />
                <Bar dataKey={activeTargetPlayer.name} fill="var(--color-chart-3)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
