import React, { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTeamStore, Player } from "@/src/store/use-store";
import { extractMatchData, ExtractedMatch } from "@/src/lib/vision";
import { Upload as UploadIcon, Check, AlertCircle, Loader2, ArrowRight, Zap, User, Link2, X } from "lucide-react";
import { cn } from "@/src/lib/utils";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "motion/react";

export default function UploadMatch() {
  const { teamId, activeDatasetId } = useTeamStore();
  const [, setLocation] = useLocation();
  const [step, setStep] = useState<"UPLOAD" | "MAP">("UPLOAD");
  const [isMultiple, setIsMultiple] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [extractedMatches, setExtractedMatches] = useState<ExtractedMatch[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState(0);

  // Mapping State
  const [currentMatchIndex, setCurrentMatchIndex] = useState(0);
  const [globalMappings, setGlobalMappings] = useState<Record<string, string>>({}); // aliasName -> masterId
  const [uniqueAliases, setUniqueAliases] = useState<{name: string, count: number}[]>([]);
  const [selectedMasterId, setSelectedMasterId] = useState<string | null>(null);

  const { data: players, refetch: refetchPlayers } = useQuery({
    queryKey: ["players", teamId],
    queryFn: async () => {
      const res = await fetch(`/api/teams/${teamId}/players`);
      return res.json();
    },
    enabled: !!teamId,
  });

  const { data: aliases } = useQuery({
    queryKey: ["aliases", teamId],
    queryFn: async () => {
      const res = await fetch(`/api/teams/${teamId}/aliases`);
      return res.json();
    },
    enabled: !!teamId,
  });

  const seedBots = async () => {
    try {
      await fetch(`/api/teams/${teamId}/seed`, { method: "POST" });
      refetchPlayers();
      alert("6 test bots have been deployed to your roster.");
    } catch (err) {
      console.error(err);
    }
  };

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement> | React.DragEvent) => {
    let selectedFiles: File[] = [];
    if ('files' in e.target && e.target.files) {
      selectedFiles = Array.from(e.target.files);
    } else if ('dataTransfer' in e && e.dataTransfer.files) {
      selectedFiles = Array.from(e.dataTransfer.files);
    }

    if (selectedFiles.length > 0) {
      const limitedFiles = isMultiple ? selectedFiles.slice(0, 15) : [selectedFiles[0]];
      setFiles(limitedFiles);
      
      const newPreviews: string[] = new Array(limitedFiles.length);
      let loadedCount = 0;
      
      limitedFiles.forEach((f: File, index: number) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          newPreviews[index] = reader.result as string;
          loadedCount++;
          if (loadedCount === limitedFiles.length) {
            setPreviews(newPreviews.filter(p => !!p));
          }
        };
        reader.readAsDataURL(f);
      });
    }
  }, [isMultiple]);

  const handleUpload = async () => {
    if (previews.length === 0) return;
    setIsExtracting(true);
    setExtractionProgress(0);
    
    const results: ExtractedMatch[] = [];
    const mappingsList: Record<string, number>[] = [];

    try {
      for (let i = 0; i < previews.length; i++) {
        console.log(`Extracting match ${i + 1} of ${previews.length}...`);
        try {
          const data = await extractMatchData(previews[i]);
          results.push(data);
          
          // Auto-mapping logic for this match
          const matchMappings: Record<string, number> = {};
          if (aliases && players) {
            data.players.forEach((extractedPlayer, pIdx) => {
              const matchedPlayerId = aliases[extractedPlayer.alias];
              if (matchedPlayerId) {
                const playerExists = players.some((p: Player) => p.id === matchedPlayerId);
                if (playerExists) {
                  matchMappings[matchedPlayerId] = pIdx;
                }
              }
            });
          }
          mappingsList.push(matchMappings);
        } catch (matchErr) {
          console.error(`Failed to extract match ${i + 1}:`, matchErr);
          // We could potentially skip and continue, but for now let's fail fast with better info
          throw new Error(`Match ${i + 1} extraction failed: ${matchErr instanceof Error ? matchErr.message : 'Unknown error'}`);
        }
        setExtractionProgress(((i + 1) / previews.length) * 100);
      }
      
      const aliasMap = new Map<string, number>();
      const initialGlobalMappings: Record<string, string> = {};

      results.forEach(match => {
        match.players.forEach(p => {
          aliasMap.set(p.alias, (aliasMap.get(p.alias) || 0) + 1);
          if (aliases && players) {
            const matchedPlayerId = aliases[p.alias];
            if (matchedPlayerId && players.some((mp: Player) => mp.id === matchedPlayerId)) {
              initialGlobalMappings[p.alias] = matchedPlayerId;
            }
          }
        });
      });

      setUniqueAliases(Array.from(aliasMap.entries()).map(([name, count]) => ({ name, count })));
      setGlobalMappings(initialGlobalMappings);
      setExtractedMatches(results);
      setCurrentMatchIndex(0);
      setStep("MAP");
      setSelectedMasterId(null);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "Extraction failed. Please try again.");
    } finally {
      setIsExtracting(false);
    }
  };

  const handleMasterClick = (id: string) => {
    setSelectedMasterId(id === selectedMasterId ? null : id);
  };

  const handleAliasClick = (aliasName: string) => {
    if (selectedMasterId) {
      setGlobalMappings(prev => ({
        ...prev,
        [aliasName]: selectedMasterId
      }));
      setSelectedMasterId(null);
    }
  };

  const removeMapping = (aliasName: string) => {
    setGlobalMappings(prev => {
      const next = { ...prev };
      delete next[aliasName];
      return next;
    });
  };

  const [isConfirming, setIsConfirming] = useState(false);

  const confirmMatch = async () => {
    if (extractedMatches.length === 0 || !players) return;
    setIsConfirming(true);

    try {
      for (let i = 0; i < extractedMatches.length; i++) {
        const match = extractedMatches[i];
        
        const matchData = {
          datasetId: activeDatasetId,
          map: match.map,
          totalFinishes: match.totalFinishes,
          totalDamage: match.totalDamage,
          timestamp: new Date().toISOString(),
          playerStats: players.map((p: Player) => {
            const mappedAliasesForPlayer = Object.keys(globalMappings).filter(alias => globalMappings[alias] === p.id);
            const matchPlayerStat = match.players.find(mp => mappedAliasesForPlayer.includes(mp.alias));

            if (matchPlayerStat) {
              return {
                playerId: p.id,
                playerName: p.name,
                alias: matchPlayerStat.alias,
                finishes: matchPlayerStat.finishes,
                damage: matchPlayerStat.damage,
                survival: matchPlayerStat.survival,
                assists: matchPlayerStat.assists,
                played: true
              };
            }
            return {
              playerId: p.id,
              playerName: p.name,
              finishes: 0,
              damage: 0,
              survival: 0,
              assists: 0,
              played: false
            };
          })
        };

        const res = await fetch(`/api/teams/${teamId}/matches`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(matchData)
        });

        if (!res.ok) throw new Error(`Failed to finalize match ${i + 1}`);
      }

      alert(`${extractedMatches.length} match(es) confirmed and archived in the Nexus Ledger.`);
      setLocation("/matches");
    } catch (err) {
      console.error(err);
      alert("Critical Error: Failed to synchronize match data.");
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tighter uppercase">Match Ingestion</h1>
          <p className="font-mono text-[10px] uppercase tracking-widest opacity-40">
            {step === "UPLOAD" ? "Step 1: Visual Extraction" : "Step 2: Identity Mapping"}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={seedBots}
            className="px-3 py-1.5 border border-accent/20 font-mono text-[9px] uppercase tracking-widest hover:bg-accent hover:text-surface transition-all flex items-center gap-2"
          >
            <Zap size={12} />
            Seed Bots
          </button>
          <div className="flex gap-2">
            <div className={cn("w-2 h-2", step === "UPLOAD" ? "bg-accent" : "bg-accent/20")} />
            <div className={cn("w-2 h-2", step === "MAP" ? "bg-accent" : "bg-accent/20")} />
          </div>
        </div>
      </div>

      {step === "UPLOAD" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="flex items-center justify-between px-1">
              <span className="font-sans text-xs font-semibold text-muted tracking-wider uppercase">Upload Mode</span>
              <div 
                className="flex items-center gap-3 cursor-pointer group"
                onClick={() => {
                  setIsMultiple(!isMultiple);
                  setFiles([]);
                  setPreviews([]);
                }}
              >
                <span className={cn("font-sans text-[10px] uppercase font-bold tracking-wider transition-opacity", !isMultiple ? "opacity-100 text-[var(--color-chart-2)]" : "opacity-40 text-muted group-hover:opacity-60")}>Single</span>
                <div className={cn(
                  "w-10 h-5 rounded-full relative transition-colors",
                  isMultiple ? "bg-[var(--color-chart-2)]" : "bg-white/10"
                )}>
                  <div className={cn(
                    "absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white transition-all",
                    isMultiple ? "left-6" : "left-1"
                  )} />
                </div>
                <span className={cn("font-sans text-[10px] uppercase font-bold tracking-wider transition-opacity", isMultiple ? "opacity-100 text-[var(--color-chart-2)]" : "opacity-40 text-muted group-hover:opacity-60")}>Multiple</span>
              </div>
            </div>

            <div 
              className={cn(
                "nexus-card aspect-video flex flex-col items-center justify-center border-dashed border-2 border-white/10 bg-white/5 transition-all cursor-pointer hover:border-white/20 hover:bg-white/10",
                previews.length > 0 ? "p-0 overflow-hidden border-solid" : "p-12"
              )}
              onClick={() => document.getElementById("file-input")?.click()}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleFileChange(e as any);
              }}
            >
              {previews.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 p-4 w-full h-full overflow-y-auto">
                  {previews.map((p, i) => (
                    <div key={i} className="aspect-video relative group rounded-xl overflow-hidden border border-white/10">
                      <img src={p} alt={`Preview ${i}`} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2 backdrop-blur-sm">
                        <span className="text-white font-sans text-xs font-bold tracking-widest">MATCH {i+1}</span>
                        <button 
                          onClick={(e) => {
                            e.stopPropagation();
                            const newPreviews = previews.filter((_, idx) => idx !== i);
                            const newFiles = files.filter((_, idx) => idx !== i);
                            setPreviews(newPreviews);
                            setFiles(newFiles);
                          }}
                          className="p-1.5 bg-red-500/20 text-red-400 rounded-full hover:bg-red-500/40 transition-colors"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                  {isMultiple && previews.length < 15 && (
                    <div className="aspect-video rounded-xl border border-dashed border-white/20 bg-white/5 flex items-center justify-center text-muted hover:border-white/40 transition-colors">
                      <UploadIcon size={24} />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <UploadIcon size={48} className="text-muted mb-4" />
                  <p className="font-sans text-sm font-medium text-white mb-2">
                    {isMultiple ? "Drop up to 15 Screenshots" : "Drop Screenshot or Click to Browse"}
                  </p>
                  <p className="text-xs font-sans text-muted">Supports JPG, PNG (Max 10MB per file)</p>
                </>
              )}
              <input 
                id="file-input" 
                type="file" 
                className="hidden" 
                accept="image/*" 
                multiple={isMultiple}
                onChange={handleFileChange} 
              />
            </div>

            <div className="nexus-card bg-white/5 space-y-4">
              <div className="flex items-center gap-2 text-[var(--color-chart-2)]">
                <Zap size={18} />
                <h3 className="font-sans text-xs uppercase tracking-widest font-bold">Vision Engine v1.5</h3>
              </div>
              <ul className="space-y-3">
                {[
                  "OCR-based player name extraction",
                  "Mathematical audit of kills & damage",
                  "Automatic map detection",
                  "Squad context verification"
                ].map((text, i) => (
                  <li key={i} className="flex items-center gap-3 text-xs font-sans text-muted">
                    <div className="w-4 h-4 rounded-full bg-[var(--color-chart-2)]/20 flex items-center justify-center">
                      <Check size={10} className="text-[var(--color-chart-2)]" />
                    </div>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col justify-center space-y-8">
            <div className="space-y-3">
              <h2 className="text-3xl font-sans font-bold tracking-tight">
                {previews.length > 1 ? `${previews.length} Matches Detected` : "Ready for Extraction?"}
              </h2>
              <p className="text-sm font-sans text-muted leading-relaxed">
                Our Gemini-powered vision engine will analyze {previews.length > 1 ? "all screenshots" : "the screenshot"} to extract map and individual player statistics.
              </p>
            </div>
            <div className="space-y-4">
              <button 
                onClick={handleUpload}
                disabled={previews.length === 0 || isExtracting}
                className="nexus-button-primary w-full py-5 text-[15px]"
              >
                {isExtracting ? (
                  <div className="flex flex-col items-center w-full">
                    <div className="flex items-center gap-3 mb-3">
                      <Loader2 className="animate-spin" size={20} />
                      <span className="font-semibold">Processing {Math.round(extractionProgress / (100 / previews.length)) || 1} of {previews.length}...</span>
                    </div>
                    <div className="w-full h-1.5 bg-black/10 rounded-full overflow-hidden">
                      <div className="h-full bg-black transition-all duration-300" style={{ width: `${extractionProgress}%` }} />
                    </div>
                  </div>
                ) : (
                  <>
                    <Zap size={20} />
                    Execute Vision Extraction
                  </>
                )}
              </button>
              {previews.length > 0 && !isExtracting && (
                <button 
                  onClick={() => { setFiles([]); setPreviews([]); }}
                  className="w-full py-3 font-sans text-sm font-medium text-muted hover:text-white transition-colors"
                >
                  Clear All
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Match Selector for Multiple Uploads */}
          {extractedMatches.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-4 border-b border-white/5 scrollbar-hide">
              {extractedMatches.map((_, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setCurrentMatchIndex(i);
                    setSelectedMasterId(null);
                  }}
                  className={cn(
                    "px-5 py-2.5 rounded-full font-sans text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-all flex items-center gap-2",
                    currentMatchIndex === i ? "bg-[var(--color-chart-2)] text-black" : "bg-white/5 text-muted hover:bg-white/10 hover:text-white"
                  )}
                >
                  Match {i + 1}
                  {extractedMatches.length > 1 && (
                    <X 
                      size={14} 
                      className={cn("transition-colors rounded-full", currentMatchIndex === i ? "hover:bg-black/20" : "hover:bg-white/20")}
                      onClick={(e) => {
                        e.stopPropagation();
                        const newMatches = extractedMatches.filter((_, idx) => idx !== i);
                        setExtractedMatches(newMatches);
                        if (currentMatchIndex >= newMatches.length) {
                          setCurrentMatchIndex(Math.max(0, newMatches.length - 1));
                        }
                      }}
                    />
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            {/* Team Players (Master) */}
            <div className="space-y-6">
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted">Master Roster (Team)</h3>
              <div className="space-y-3">
                {players?.map((player: Player) => {
                  const mappedAliases = Object.keys(globalMappings).filter(alias => globalMappings[alias] === player.id);
                  const isMapped = mappedAliases.length > 0;
                  const isSelected = selectedMasterId === player.id;
                  
                  return (
                    <div 
                      key={player.id}
                      onClick={() => handleMasterClick(player.id)}
                      className={cn(
                        "nexus-card flex items-center justify-between cursor-pointer transition-all border p-4",
                        isSelected ? "border-[var(--color-chart-2)] bg-[var(--color-chart-2)]/5 shadow-[0_0_15px_var(--color-chart-2)]" : "border-white/5 bg-white/5 hover:bg-white/10",
                        isMapped && !isSelected ? "opacity-60" : ""
                      )}
                    >
                      <div className="flex items-center gap-4">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center font-sans text-xs",
                          isMapped ? "bg-[var(--color-chart-3)]/20 text-[var(--color-chart-3)]" : "bg-white/10 text-white"
                        )}>
                          {isMapped ? <Check size={18} /> : <User size={18} />}
                        </div>
                        <div>
                          <p className="font-sans text-sm font-bold tracking-tight">{player.name}</p>
                          <p className="text-xs font-sans text-muted">{player.role}</p>
                        </div>
                      </div>
                      {isMapped && (
                        <div className="text-xs font-sans text-right">
                          <span className="text-muted">Mapped to:</span><br/>
                          <span className="font-semibold text-[var(--color-chart-3)] tracking-wider uppercase">{mappedAliases.join(", ")}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Extracted Players (Alias) */}
            <div className="space-y-6">
              <h3 className="font-sans text-xs font-semibold uppercase tracking-wider text-muted">
                Extracted Data (Global Aliases)
              </h3>
              
              {/* Same Section */}
              {uniqueAliases.filter(a => a.count === extractedMatches.length).length > 0 && (
                <div className="space-y-4 mb-8">
                  <div className="flex items-center gap-3 border-b border-white/5 pb-3">
                    <div className="w-6 h-6 rounded-full bg-[var(--color-chart-3)]/20 flex items-center justify-center">
                      <Check size={14} className="text-[var(--color-chart-3)]" />
                    </div>
                    <h4 className="font-sans text-xs font-semibold tracking-wider uppercase text-white">Same (All Matches)</h4>
                  </div>
                  {uniqueAliases.filter(a => a.count === extractedMatches.length).map(alias => {
                    const masterId = globalMappings[alias.name];
                    const master = players?.find((mp: Player) => mp.id === masterId);
                    
                    return (
                      <div 
                        key={alias.name}
                        onClick={() => handleAliasClick(alias.name)}
                        className={cn(
                          "nexus-card flex items-center justify-between cursor-pointer transition-all border p-4",
                          master ? "border-[var(--color-chart-3)]/40 bg-[var(--color-chart-3)]/5" : "border-white/5 bg-white/5 hover:bg-white/10",
                          selectedMasterId && !master ? "ring-1 ring-[var(--color-chart-2)] shadow-[0_0_10px_var(--color-chart-2)]" : ""
                        )}
                      >
                        <div className="space-y-1">
                          <p className="font-sans text-sm font-bold tracking-tight">{alias.name}</p>
                          <p className="text-xs font-sans text-muted">Appears in all {alias.count} matches</p>
                        </div>
                        {master ? (
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--color-chart-3)]/20 text-[var(--color-chart-3)] font-sans text-xs font-bold tracking-wider uppercase">
                              <Link2 size={12} />
                              {master.name}
                            </div>
                            <button 
                              onClick={(e) => { e.stopPropagation(); removeMapping(alias.name); }}
                              className="p-1.5 rounded-full hover:bg-red-500/20 text-red-500 transition-colors"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        ) : (
                          <div className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider">
                            {selectedMasterId ? "Tap to Map" : "Unmapped"}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Different Section */}
              {uniqueAliases.filter(a => a.count < extractedMatches.length).length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center gap-3 border-b border-white/5 pb-3">
                    <div className="w-6 h-6 rounded-full bg-[var(--color-chart-4)]/20 flex items-center justify-center">
                      <AlertCircle size={14} className="text-[var(--color-chart-4)]" />
                    </div>
                    <h4 className="font-sans text-xs font-semibold tracking-wider uppercase text-white">Different (Some Matches)</h4>
                  </div>
                  {uniqueAliases.filter(a => a.count < extractedMatches.length).map(alias => {
                    const masterId = globalMappings[alias.name];
                    const master = players?.find((mp: Player) => mp.id === masterId);
                    
                    return (
                      <div 
                        key={alias.name}
                        onClick={() => handleAliasClick(alias.name)}
                        className={cn(
                          "nexus-card flex items-center justify-between cursor-pointer transition-all border p-4",
                          master ? "border-[var(--color-chart-3)]/40 bg-[var(--color-chart-3)]/5" : "border-white/5 bg-white/5 hover:bg-white/10",
                          selectedMasterId && !master ? "ring-1 ring-[var(--color-chart-2)] shadow-[0_0_10px_var(--color-chart-2)]" : ""
                        )}
                      >
                        <div className="space-y-1">
                          <p className="font-sans text-sm font-bold tracking-tight">{alias.name}</p>
                          <p className="text-xs font-sans text-muted">Appears in {alias.count} match{alias.count > 1 ? 'es' : ''}</p>
                        </div>
                        {master ? (
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--color-chart-3)]/20 text-[var(--color-chart-3)] font-sans text-xs font-bold tracking-wider uppercase">
                              <Link2 size={12} />
                              {master.name}
                            </div>
                            <button 
                              onClick={(e) => { e.stopPropagation(); removeMapping(alias.name); }}
                              className="p-1.5 rounded-full hover:bg-red-500/20 text-red-500 transition-colors"
                            >
                              <X size={16} />
                            </button>
                          </div>
                        ) : (
                          <div className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider">
                            {selectedMasterId ? "Tap to Map" : "Unmapped"}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="nexus-card bg-white/5 border-none p-6 flex flex-col md:flex-row items-center justify-between gap-8 mt-8">
            <div className="flex flex-wrap justify-center gap-8 md:gap-12">
              <div className="text-center">
                <p className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider mb-2">Map</p>
                <p className="font-bold font-sans text-lg text-white">
                  {extractedMatches.length > 1 ? "Multiple Maps" : extractedMatches[0]?.map || "Unknown"}
                </p>
              </div>
              <div className="text-center">
                <p className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider mb-2">Mapped Aliases</p>
                <p className="font-bold font-sans text-lg text-white">{Object.keys(globalMappings).length} <span className="text-muted">/ {uniqueAliases.length}</span></p>
              </div>
              {extractedMatches.length > 1 && (
                <div className="text-center border-l border-white/10 pl-8 md:pl-12">
                  <p className="text-[10px] font-sans font-semibold text-muted uppercase tracking-wider mb-2">Total Matches</p>
                  <p className="font-bold font-sans text-lg text-white">{extractedMatches.length}</p>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
              <button 
                onClick={() => setStep("UPLOAD")}
                className="px-6 py-3 rounded-xl border border-white/10 font-sans text-sm font-semibold text-muted hover:bg-white/5 hover:text-white transition-colors text-center"
              >
                Reset
              </button>
              <button 
                onClick={confirmMatch}
                disabled={Object.keys(globalMappings).length === 0 || isConfirming}
                className="nexus-button-primary px-8 py-3"
              >
                {isConfirming ? (
                  <>
                    <Loader2 className="animate-spin" size={18} />
                    Synchronizing...
                  </>
                ) : (
                  <>
                    Finalize {extractedMatches.length > 1 ? "All Matches" : "Ingestion"}
                    <ArrowRight size={18} />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
