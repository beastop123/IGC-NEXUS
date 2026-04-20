import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Player {
  id: string;
  name: string;
  role: 'LEADER' | 'PLAYER';
  status: 'ACTIVE' | 'INACTIVE' | 'REMOVED';
  nexusScore?: number;
  avgDmg?: number;
  avgFin?: number;
  avgSurv?: number;
  avgAst?: number;
  matchesPlayed?: number;
}

interface TeamState {
  teamId: string | null;
  teamName: string | null;
  role: 'LEADER' | 'PLAYER' | null;
  user: any | null;
  isInitialized: boolean;
  activeDatasetId: string | null;
  setTeam: (id: string, name: string, role: 'LEADER' | 'PLAYER') => void;
  setUser: (user: any) => void;
  setInitialized: (val: boolean) => void;
  setActiveDataset: (id: string | null) => void;
  clearTeam: () => void;
}

export const useTeamStore = create<TeamState>()(
  persist(
    (set) => ({
      teamId: null,
      teamName: null,
      role: null,
      user: null,
      isInitialized: false,
      activeDatasetId: null,
      setTeam: (id, name, role) => set({ teamId: id, teamName: name, role }),
      setUser: (user) => set({ user }),
      setInitialized: (val) => set({ isInitialized: val }),
      setActiveDataset: (id) => set({ activeDatasetId: id }),
      clearTeam: () => set({ teamId: null, teamName: null, role: null, user: null, activeDatasetId: null }),
    }),
    { name: 'igc-nexus-session' }
  )
);

interface CompareState {
  isComparing: boolean;
  basePlayer: Player | null;
  targetPlayerId: string | null;
  startCompare: (player: Player) => void;
  setTarget: (id: string) => void;
  cancelCompare: () => void;
}

export const useCompareStore = create<CompareState>((set) => ({
  isComparing: false,
  basePlayer: null,
  targetPlayerId: null,
  startCompare: (player) => set({ isComparing: true, basePlayer: player, targetPlayerId: null }),
  setTarget: (id) => set({ targetPlayerId: id }),
  cancelCompare: () => set({ isComparing: false, basePlayer: null, targetPlayerId: null }),
}));
