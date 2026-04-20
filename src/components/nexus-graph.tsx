import React, { useState, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from "recharts";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { cn } from "@/src/lib/utils";

interface NexusGraphProps {
  history: any[];
  players: any[];
}

type Metric = "nexusScore" | "finishes" | "damage" | "survival" | "assists";
type GraphMode = "OVERALL" | "AVERAGE";

export function NexusGraph({ history, players }: NexusGraphProps) {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<Metric | null>(null);
  const [mode, setMode] = useState<GraphMode>("OVERALL");
  const [drillDownDay, setDrillDownDay] = useState<number | null>(null);
  const [isPlayerDropdownOpen, setIsPlayerDropdownOpen] = useState(false);
  const [isModeDropdownOpen, setIsModeDropdownOpen] = useState(false);

  const selectedPlayer = useMemo(() => 
    players.find(p => p.id === selectedPlayerId), 
    [players, selectedPlayerId]
  );

  const chartData = useMemo(() => {
    if (drillDownDay !== null) {
      const dayData = history.find(h => h.day === drillDownDay);
      if (!dayData) return [];
      
      return dayData.matches.map((m: any) => {
        const base = { name: `Match ${m.matchIndex}`, day: drillDownDay };
        if (selectedPlayerId) {
          const ps = m.playerStats.find((s: any) => s.playerId === selectedPlayerId);
          return {
            ...base,
            damage: ps?.damage || 0,
            finishes: ps?.finishes || 0,
            survival: ps?.survival || 0,
            assists: ps?.assists || 0,
            nexusScore: ps?.nexusScore || 0
          };
        } else {
          return {
            ...base,
            damage: m.totalDamage || 0,
            finishes: m.totalFinishes || 0,
            survival: m.playerStats.reduce((acc: number, s: any) => acc + (s.survival || 0), 0),
            assists: m.playerStats.reduce((acc: number, s: any) => acc + (s.assists || 0), 0),
            nexusScore: m.nexusScore || 0
          };
        }
      });
    }

    return history.map(h => {
      const base = { name: `Day ${h.day}`, day: h.day };
      const prefix = mode === "OVERALL" ? "total" : "avg";
      
      if (selectedPlayerId) {
        const pStats = h.players.find((p: any) => p.playerId === selectedPlayerId);
        return {
          ...base,
          damage: pStats?.[`${prefix}Damage`] || 0,
          finishes: pStats?.[`${prefix}Finishes`] || 0,
          survival: pStats?.[`${prefix}Survival`] || 0,
          assists: pStats?.[`${prefix}Assists`] || 0,
          nexusScore: pStats?.nexusScore || 0
        };
      } else {
        return {
          ...base,
          damage: h[`${prefix}Damage`] || 0,
          finishes: h[`${prefix}Finishes`] || 0,
          survival: h[`${prefix}Survival`] || 0,
          assists: h[`${prefix}Assists`] || 0,
          nexusScore: h.nexusScore || 0
        };
      }
    });
  }, [history, selectedPlayerId, mode, drillDownDay]);

  const metrics = [
    { id: "nexusScore", label: "Nexus", color: "var(--color-chart-5)", axis: "left" },
    { id: "finishes", label: "Finishes", color: "var(--color-chart-2)", axis: "left2" },
    { id: "damage", label: "Damage", color: "var(--color-chart-1)", axis: "right" },
    { id: "survival", label: "Survival", color: "var(--color-chart-4)", axis: "right" },
    { id: "assists", label: "Assists", color: "var(--color-chart-3)", axis: "left2" },
  ];

  const handleDayClick = (data: any) => {
    if (drillDownDay !== null) return;
    
    let day: number | undefined;
    
    if (data && data.activePayload && data.activePayload[0]) {
      day = data.activePayload[0].payload.day;
    } else if (data && data.activeLabel) {
      const dayStr = data.activeLabel.replace('Day ', '');
      const parsed = parseInt(dayStr, 10);
      if (!isNaN(parsed)) day = parsed;
    } else if (data && data.payload) {
      day = data.payload.day;
    } else if (data && typeof data === 'object' && 'name' in data) {
        const dayStr = data.name.replace('Day ', '');
        const parsed = parseInt(dayStr, 10);
        if (!isNaN(parsed)) day = parsed;
    }

    if (day !== undefined && day !== null && !isNaN(day)) {
      setDrillDownDay(day);
    }
  };

  const handleXAxisClick = (payload: any) => {
    if (drillDownDay !== null || !payload || !payload.value) return;
    const dayStr = payload.value.replace('Day ', '');
    const parsed = parseInt(dayStr, 10);
    if (!isNaN(parsed)) {
      setDrillDownDay(parsed);
    }
  };

  return (
    <div className="nexus-card p-0 overflow-hidden flex flex-col h-[550px] bg-white/5 border-white/10 shadow-[0_8px_30px_rgb(0,0,0,0.4)] backdrop-blur-xl">
      {/* Header */}
      <div className="border-b border-white/10 flex flex-wrap items-center bg-black/40">
        <div className="relative border-r border-white/10">
          <button 
            onClick={() => {
              setIsPlayerDropdownOpen(!isPlayerDropdownOpen);
              setIsModeDropdownOpen(false);
            }}
            className="px-6 py-4 flex items-center gap-3 font-sans text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/5 transition-colors"
          >
            {selectedPlayer ? selectedPlayer.name : "Team Overall"}
            <ChevronDown size={14} className={cn("transition-transform text-muted", isPlayerDropdownOpen && "rotate-180")} />
          </button>
          
          {isPlayerDropdownOpen && (
            <div className="absolute top-full left-0 w-48 bg-[#09090b] border border-white/10 shadow-xl z-50">
              <button 
                onClick={() => { setSelectedPlayerId(null); setIsPlayerDropdownOpen(false); }}
                className="w-full text-left px-4 py-3 font-sans text-xs font-semibold uppercase tracking-wider hover:bg-white/5 border-b border-white/5 text-white"
              >
                Team Overall
              </button>
              {players.map(p => (
                <button 
                  key={p.id}
                  onClick={() => { setSelectedPlayerId(p.id); setIsPlayerDropdownOpen(false); }}
                  className="w-full text-left px-4 py-3 font-sans text-xs font-semibold uppercase tracking-wider hover:bg-white/5 border-b border-white/5 text-muted hover:text-white"
                >
                  {p.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <button 
          onClick={() => setSelectedMetric(null)}
          className={cn(
            "px-6 py-4 font-sans text-xs font-semibold uppercase tracking-wider border-r border-white/10 transition-colors",
            selectedMetric === null ? "bg-[var(--color-chart-2)]/20 text-[var(--color-chart-2)]" : "text-muted hover:bg-white/5 hover:text-white"
          )}
        >
          Overall
        </button>

        {metrics.map(m => (
          <button 
            key={m.id}
            onClick={() => setSelectedMetric(m.id as Metric)}
            className={cn(
              "hidden sm:block px-6 py-4 font-sans text-xs font-semibold uppercase tracking-wider border-r border-white/10 transition-colors",
              selectedMetric === m.id ? "bg-[var(--color-chart-2)]/20 text-[var(--color-chart-2)]" : "text-muted hover:bg-white/5 hover:text-white"
            )}
          >
            {m.label}
          </button>
        ))}

        <div className="ml-auto flex items-center px-4 gap-4">
          {drillDownDay !== null && (
            <button 
              onClick={() => setDrillDownDay(null)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--color-chart-2)]/20 text-[var(--color-chart-2)] font-sans text-xs font-semibold uppercase tracking-wider hover:bg-[var(--color-chart-2)] hover:text-black transition-all"
            >
              <ChevronLeft size={14} />
              Return
            </button>
          )}

          <div className="relative border-l border-white/10 pl-4">
            <button 
              onClick={() => {
                setIsModeDropdownOpen(!isModeDropdownOpen);
                setIsPlayerDropdownOpen(false);
              }}
              className="flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-wider text-white bg-transparent outline-none cursor-pointer"
            >
              {mode === "OVERALL" ? "Mode: Overall" : "Mode: Average"}
              <ChevronDown size={14} className={cn("transition-transform text-muted", isModeDropdownOpen && "rotate-180")} />
            </button>

            {isModeDropdownOpen && (
              <div className="absolute top-full right-0 mt-3 w-40 bg-[#09090b] border border-white/10 shadow-xl z-50 rounded-md overflow-hidden">
                <button 
                  onClick={() => { setMode("OVERALL"); setIsModeDropdownOpen(false); }}
                  className={cn(
                    "w-full text-left px-4 py-3 font-sans text-xs font-semibold uppercase tracking-wider hover:bg-white/5 border-b border-white/5 transition-colors",
                    mode === "OVERALL" ? "text-[var(--color-chart-2)]" : "text-muted hover:text-white"
                  )}
                >
                  Overall
                </button>
                <button 
                  onClick={() => { setMode("AVERAGE"); setIsModeDropdownOpen(false); }}
                  className={cn(
                    "w-full text-left px-4 py-3 font-sans text-xs font-semibold uppercase tracking-wider hover:bg-white/5 transition-colors",
                    mode === "AVERAGE" ? "text-[var(--color-chart-2)]" : "text-muted hover:text-white"
                  )}
                >
                  Average
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chart Area */}
      <div className={cn("flex-1 p-6 pl-0 relative", drillDownDay === null && "cursor-pointer")}>
        {drillDownDay !== null && (
          <div className="absolute top-4 left-8 z-10 flex items-center gap-2">
            <span className="font-sans text-xs font-bold uppercase tracking-wider bg-[var(--color-chart-2)] text-black px-3 py-1 rounded-full shadow-[0_0_10px_var(--color-chart-2)]">
              Day {drillDownDay} Matches
            </span>
          </div>
        )}

        <ResponsiveContainer width="100%" height="100%">
          <LineChart 
            data={chartData} 
            onClick={drillDownDay === null ? handleDayClick : undefined}
            margin={{ top: 30, right: 30, left: 20, bottom: 20 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
            <XAxis 
              dataKey="name" 
              axisLine={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 }}
              tickLine={false}
              tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'Inter', fontWeight: 500, cursor: drillDownDay === null ? 'pointer' : 'default' }}
              dy={15}
              onClick={drillDownDay === null ? handleXAxisClick : undefined}
              label={drillDownDay === null ? { value: 'Session Days (Tap a node to drill down)', position: 'insideBottom', offset: -15, fontSize: 11, fontFamily: 'Inter', fill: '#a1a1aa' } : undefined}
            />
            {(!selectedMetric || metrics.find(m => m.id === selectedMetric)?.axis.startsWith('left')) && (
              <YAxis 
                yAxisId="left"
                axisLine={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 }}
                tickLine={false}
                tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'Inter', fontWeight: 500 }}
                label={!selectedMetric ? undefined : { value: metrics.find(m => m.id === selectedMetric)?.label, angle: -90, position: 'insideLeft', fontSize: 11, fontFamily: 'Inter', fill: '#a1a1aa' }}
                domain={selectedMetric === 'nexusScore' || !selectedMetric ? [0, 100] : ['auto', 'auto']}
              />
            )}
            {!selectedMetric && (
               <YAxis 
                yAxisId="left2"
                axisLine={false}
                tickLine={false}
                tick={false}
                width={0}
              />
            )}
            {(!selectedMetric || metrics.find(m => m.id === selectedMetric)?.axis === 'right') && (
              <YAxis 
                yAxisId="right"
                orientation="right"
                axisLine={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 }}
                tickLine={false}
                tick={{ fill: '#a1a1aa', fontSize: 11, fontFamily: 'Inter', fontWeight: 500 }}
                label={!selectedMetric ? undefined : { value: metrics.find(m => m.id === selectedMetric)?.label, angle: 90, position: 'insideRight', fontSize: 11, fontFamily: 'Inter', fill: '#a1a1aa' }}
              />
            )}
            <Tooltip 
              contentStyle={{ 
                backgroundColor: 'rgba(9, 9, 11, 0.9)', 
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '12px',
                fontFamily: 'Inter',
                fontSize: '13px',
                fontWeight: 500,
                color: '#fafafa',
                boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.5), 0 8px 10px -6px rgb(0 0 0 / 0.5)',
                backdropFilter: 'blur(8px)'
              }}
              itemStyle={{ color: '#fafafa', paddingTop: '4px' }}
              cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 2 }}
            />
            <Legend 
              layout="horizontal"
              verticalAlign="top" 
              align="center"
              iconType="circle"
              wrapperStyle={{ 
                paddingBottom: '20px',
                fontFamily: 'Inter',
                fontSize: '12px',
                fontWeight: 600,
                color: '#e4e4e7',
                textTransform: 'uppercase',
                letterSpacing: '0.05em'
              }}
            />
            
            {metrics.map(m => {
              if (selectedMetric && selectedMetric !== m.id) return null;
              return (
                <Line
                  key={m.id}
                  yAxisId={selectedMetric ? m.axis.replace('2','') : m.axis}
                  type="monotone"
                  dataKey={m.id}
                  stroke={m.color}
                  strokeWidth={3}
                  dot={{ r: 4, fill: m.color, strokeWidth: 0 }}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: '#000', cursor: drillDownDay === null ? 'pointer' : 'default', onClick: drillDownDay === null ? handleDayClick : undefined }}
                  name={m.label}
                  animationDuration={700}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
