import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Prompt 4: Input validation schema
const MatchSchema = z.object({
  datasetId: z.string().optional(),
  map: z.string().optional(),
  totalFinishes: z.number().nonnegative(),
  totalDamage: z.number().nonnegative(),
  timestamp: z.string(),
  playerStats: z.array(z.object({
    playerId: z.string(),
    playerName: z.string(),
    alias: z.string().optional(),
    finishes: z.number().nonnegative(),
    damage: z.number().nonnegative(),
    survival: z.number().nonnegative(),
    assists: z.number().nonnegative(),
    played: z.boolean()
  }))
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  // 1. Security Headers (Helmet)
  app.use(helmet({
    contentSecurityPolicy: false, // Disabled for local dev / Vite compatibility
  }));

  // 2. Input Sanitization / Size Limits (Prompt 4)
  // Limited strictly to 1mb to prevent oversized payload attacks
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ limit: '1mb', extended: true }));

  app.use(cors());

  // 3. Rate Limiting (Prompt 1)
  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200, // Limit each IP to 200 requests per `window`
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many requests, please try again later." }
  });

  // Strict Login/Auth Rate Limiter (Prompt 1)
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit strictly to 5 attempts
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many login attempts from this IP, please try again after 15 minutes." }
  });

  app.use('/api/', generalLimiter);

  // In-memory store for demo
  const store = {
    teams: [
      { id: "team-1", name: "IGC ELITE", code: "IGC-8822-X" }
    ] as any[],
    datasets: [
      { id: "default", teamId: "team-1", name: "Current Era", status: "ACTIVE", createdAt: new Date().toISOString() }
    ] as any[],
    players: [
      { id: "p1", teamId: "team-1", name: "Ghost", role: "LEADER", status: "ACTIVE" },
      { id: "p2", teamId: "team-1", name: "Viper", role: "PLAYER", status: "ACTIVE" },
      { id: "p3", teamId: "team-1", name: "Raven", role: "PLAYER", status: "ACTIVE" },
      { id: "p4", teamId: "team-1", name: "Blade", role: "PLAYER", status: "ACTIVE" },
    ] as any[],
    matches: [] as any[],
    aliases: [] as any[],
  };

  const calculateNexusScore = (player: any) => {
    const DI = Math.min(100, (player.avgDmg / 500) * 100);
    const FI = Math.min(100, (player.avgFin / 4) * 100);
    const SI = Math.min(100, (player.avgSurv / 1350) * 100);
    const AI = Math.min(100, (player.avgAst / 3) * 100);
    
    // NEW WEIGHTS: Finishes 40%, Survival 30%, Damage 20%, Assists 10%
    return (0.4 * FI) + (0.3 * SI) + (0.2 * DI) + (0.1 * AI);
  };

  // API Routes
  const api = express.Router();

  api.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Strict Rate Limiting applied to a simulated sensitive route
  api.post("/auth/login", loginLimiter, (req, res) => {
    // In actual Firebase app, login is client-side. 
    // This endpoint exists to demonstrate backend strict limiting as requested.
    res.status(200).json({ message: "Login attempt recorded." });
  });

  // Datasets
  api.get("/teams/:id/datasets", (req, res) => {
    const datasets = store.datasets.filter(d => d.teamId === req.params.id);
    
    // If team has no datasets, create a default one
    if (datasets.length === 0) {
      const defaultDataset = {
        id: Math.random().toString(36).substring(2, 10),
        teamId: req.params.id,
        name: "Initial Era",
        status: "ACTIVE",
        createdAt: new Date().toISOString()
      };
      store.datasets.push(defaultDataset);
      datasets.push(defaultDataset);
    }

    const enhancedDatasets = datasets.map(d => {
      const dMatches = store.matches.filter(m => m.teamId === req.params.id && m.datasetId === d.id);
      
      const uniquePlayers = new Set<string>();
      dMatches.forEach(m => {
        m.playerStats?.forEach((ps: any) => {
          if (ps.played) uniquePlayers.add(ps.playerId);
        });
      });

      return {
        ...d,
        matchesCount: dMatches.length,
        playersCount: uniquePlayers.size,
      };
    });
    
    res.json(enhancedDatasets);
  });

  api.post("/teams/:id/datasets", (req, res) => {
    const dataset = {
      id: Math.random().toString(36).substring(2, 10),
      teamId: req.params.id,
      name: req.body.name || `Era ${store.datasets.length + 1}`,
      status: "ACTIVE",
      createdAt: new Date().toISOString()
    };
    store.datasets.push(dataset);
    res.json(dataset);
  });

  api.put("/teams/:id/datasets/:datasetId/status", (req, res) => {
    const dataset = store.datasets.find(d => d.id === req.params.datasetId && d.teamId === req.params.id);
    if (!dataset) return res.status(404).json({ error: "Dataset not found" });
    dataset.status = req.body.status;
    res.json(dataset);
  });

  // Teams
  api.post("/teams", (req, res) => {
    const { name } = req.body;
    const team = {
      id: Math.random().toString(36).substring(2, 10),
      name,
      code: Math.random().toString(36).substring(2, 10).toUpperCase(),
    };
    store.teams.push(team);
    res.json(team);
  });

  api.get("/teams/:id", (req, res) => {
    const team = store.teams.find(t => t.id === req.params.id);
    if (!team) return res.status(404).json({ error: "Team not found" });
    res.json(team);
  });

  api.post("/teams/join", (req, res) => {
    const { code } = req.body;
    const team = store.teams.find(t => t.code === code);
    if (!team) return res.status(404).json({ error: "Invalid code" });
    res.json(team);
  });

  // Players
  api.get("/teams/:id/players", (req, res) => {
    const players = store.players.filter(p => p.teamId === req.params.id);
    res.json(players.map(p => ({ ...p, nexusScore: calculateNexusScore(p) })));
  });

  api.post("/teams/:id/players", (req, res) => {
    const player = {
      id: Math.random().toString(36).substring(2, 10),
      teamId: req.params.id,
      ...req.body,
    };
    store.players.push(player);
    res.json(player);
  });

  // Aliases
  api.get("/teams/:id/aliases", (req, res) => {
    const teamAliases = store.aliases.filter(a => a.teamId === req.params.id);
    const aliasMap = teamAliases.reduce((acc, a) => {
      acc[a.alias] = a.playerId;
      return acc;
    }, {} as Record<string, string>);
    res.json(aliasMap);
  });

  // Matches
  api.get("/teams/:id/matches", (req, res) => {
    const datasetId = req.query.datasetId as string;
    let matches = store.matches.filter(m => m.teamId === req.params.id);
    if (datasetId) {
      matches = matches.filter(m => m.datasetId === datasetId);
    }
    res.json(matches);
  });

  api.post("/teams/:id/matches", (req, res) => {
    // Input sanitization and validation (Prompt 4)
    const parseResult = MatchSchema.safeParse(req.body);
    if (!parseResult.success) {
      return res.status(400).json({ 
        error: "Malformed request payload", 
        details: parseResult.error.format() 
      });
    }

    const validData = parseResult.data;
    const teamId = req.params.id;
    const datasetId = validData.datasetId || "default"; // Fallback to default
    
    const teamMatches = store.matches.filter(m => m.teamId === teamId && m.datasetId === datasetId);
    
    let sessionDay = 1;
    if (teamMatches.length > 0) {
      const latestMatch = teamMatches.reduce((prev, current) => (prev.sessionDay > current.sessionDay) ? prev : current);
      
      const getISTDate = (dateStr: string) => {
        const date = new Date(dateStr);
        const istOffset = 5.5 * 60 * 60 * 1000;
        const istDate = new Date(date.getTime() + istOffset);
        return istDate.toISOString().split('T')[0];
      };

      const latestDate = getISTDate(latestMatch.timestamp);
      const currentDate = getISTDate(new Date().toISOString());

      if (currentDate > latestDate) {
        sessionDay = latestMatch.sessionDay + 1;
      } else {
        sessionDay = latestMatch.sessionDay;
      }
    }

    const match = {
      id: Math.random().toString(36).substring(2, 10),
      teamId,
      datasetId,
      sessionDay,
      ...validData,
    };
    store.matches.push(match);

    match.playerStats.forEach((ps: any) => {
      if (ps.played && ps.alias) {
        const existing = store.aliases.find(a => a.teamId === teamId && a.alias === ps.alias);
        if (existing) {
          existing.playerId = ps.playerId;
        } else {
          store.aliases.push({ teamId, alias: ps.alias, playerId: ps.playerId });
        }
      }
    });

    res.json(match);
  });

  // Analytics
  api.get("/teams/:id/analytics", (req, res) => {
    const teamId = req.params.id;
    const datasetId = req.query.datasetId as string;
    
    const teamPlayers = store.players.filter(p => p.teamId === teamId);
    
    let teamMatches = store.matches.filter(m => m.teamId === teamId);
    if (datasetId) {
      teamMatches = teamMatches.filter(m => m.datasetId === datasetId);
    }

    const roster = teamPlayers.map(player => {
      // Filter matches where this player actually played
      const playerMatches = teamMatches.filter(m => 
        m.playerStats?.find((ps: any) => ps.playerId === player.id && ps.played)
      );

      if (playerMatches.length === 0) {
        return {
          ...player,
          nexusScore: 0,
          avgDmg: 0,
          avgFin: 0,
          avgSurv: 0,
          avgAst: 0,
          matchesPlayed: 0
        };
      }

      const totalDmg = playerMatches.reduce((acc, m) => {
        const ps = m.playerStats.find((s: any) => s.playerId === player.id);
        return acc + (ps?.damage || 0);
      }, 0);

      const totalFin = playerMatches.reduce((acc, m) => {
        const ps = m.playerStats.find((s: any) => s.playerId === player.id);
        return acc + (ps?.finishes || 0);
      }, 0);

      const totalSurv = playerMatches.reduce((acc, m) => {
        const ps = m.playerStats.find((s: any) => s.playerId === player.id);
        return acc + (ps?.survival || 0);
      }, 0);

      const totalAst = playerMatches.reduce((acc, m) => {
        const ps = m.playerStats.find((s: any) => s.playerId === player.id);
        return acc + (ps?.assists || 0);
      }, 0);

      const stats = {
        ...player,
        avgDmg: totalDmg / playerMatches.length,
        avgFin: totalFin / playerMatches.length,
        avgSurv: totalSurv / playerMatches.length,
        avgAst: totalAst / playerMatches.length,
        matchesPlayed: playerMatches.length
      };

      return {
        ...stats,
        nexusScore: calculateNexusScore(stats)
      };
    });

    const totalTeamDamage = teamMatches.reduce((acc, m) => acc + (m.totalDamage || 0), 0);
    const totalTeamFinishes = teamMatches.reduce((acc, m) => acc + (m.totalFinishes || 0), 0);

    // Group matches by sessionDay
    const historyMap = new Map<number, any[]>();
    teamMatches.forEach(m => {
      const day = m.sessionDay || 1;
      if (!historyMap.has(day)) historyMap.set(day, []);
      historyMap.get(day)?.push(m);
    });

    const history = Array.from(historyMap.entries()).map(([day, dayMatches]) => {
      const dayTotalDamage = dayMatches.reduce((acc, m) => acc + (m.totalDamage || 0), 0);
      const dayTotalFinishes = dayMatches.reduce((acc, m) => acc + (m.totalFinishes || 0), 0);
      const dayTotalSurvival = dayMatches.reduce((acc, m) => {
        return acc + m.playerStats.reduce((pAcc: number, ps: any) => pAcc + (ps.survival || 0), 0);
      }, 0);
      const dayTotalAssists = dayMatches.reduce((acc, m) => {
        return acc + m.playerStats.reduce((pAcc: number, ps: any) => pAcc + (ps.assists || 0), 0);
      }, 0);

      // Player specific stats for this day
      const dayPlayers = teamPlayers.map(player => {
        const pMatches = dayMatches.filter(m => m.playerStats.find((ps: any) => ps.playerId === player.id && ps.played));
        const pTotalDmg = pMatches.reduce((acc, m) => acc + (m.playerStats.find((ps: any) => ps.playerId === player.id)?.damage || 0), 0);
        const pTotalFin = pMatches.reduce((acc, m) => acc + (m.playerStats.find((ps: any) => ps.playerId === player.id)?.finishes || 0), 0);
        const pTotalSurv = pMatches.reduce((acc, m) => acc + (m.playerStats.find((ps: any) => ps.playerId === player.id)?.survival || 0), 0);
        const pTotalAst = pMatches.reduce((acc, m) => acc + (m.playerStats.find((ps: any) => ps.playerId === player.id)?.assists || 0), 0);
        
        const pStats = {
          avgDmg: pMatches.length > 0 ? pTotalDmg / pMatches.length : 0,
          avgFin: pMatches.length > 0 ? pTotalFin / pMatches.length : 0,
          avgSurv: pMatches.length > 0 ? pTotalSurv / pMatches.length : 0,
          avgAst: pMatches.length > 0 ? pTotalAst / pMatches.length : 0,
        };

        return {
          playerId: player.id,
          name: player.name,
          totalDamage: pTotalDmg,
          totalFinishes: pTotalFin,
          totalSurvival: pTotalSurv,
          totalAssists: pTotalAst,
          avgDamage: pStats.avgDmg,
          avgFinishes: pStats.avgFin,
          avgSurvival: pStats.avgSurv,
          avgAssists: pStats.avgAst,
          nexusScore: calculateNexusScore(pStats),
          matchesPlayed: pMatches.length
        };
      });

      return {
        day,
        totalDamage: dayTotalDamage,
        totalFinishes: dayTotalFinishes,
        totalSurvival: dayTotalSurvival,
        totalAssists: dayTotalAssists,
        avgDamage: dayTotalDamage / dayMatches.length,
        avgFinishes: dayTotalFinishes / dayMatches.length,
        avgSurvival: dayTotalSurvival / dayMatches.length,
        avgAssists: dayTotalAssists / dayMatches.length,
        nexusScore: dayPlayers.reduce((acc, p) => acc + p.nexusScore, 0) / dayPlayers.length,
        matches: dayMatches.map((m, idx) => {
          const mPlayers = m.playerStats.map((ps: any) => {
            const pStats = {
              avgDmg: ps.damage || 0,
              avgFin: ps.finishes || 0,
              avgSurv: ps.survival || 0,
              avgAst: ps.assists || 0,
            };
            return {
              ...ps,
              nexusScore: calculateNexusScore(pStats)
            };
          });

          const mAvgStats = {
            avgDmg: (m.totalDamage || 0) / 4,
            avgFin: (m.totalFinishes || 0) / 4,
            avgSurv: m.playerStats.reduce((acc: number, ps: any) => acc + (ps.survival || 0), 0) / 4,
            avgAst: m.playerStats.reduce((acc: number, ps: any) => acc + (ps.assists || 0), 0) / 4,
          };

          return {
            ...m,
            matchIndex: idx + 1,
            playerStats: mPlayers,
            nexusScore: calculateNexusScore(mAvgStats)
          };
        }),
        players: dayPlayers
      };
    }).sort((a, b) => a.day - b.day);

    res.json({
      matches: teamMatches.length,
      avgDamage: teamMatches.length > 0 ? totalTeamDamage / teamMatches.length : 0,
      avgFinishes: teamMatches.length > 0 ? totalTeamFinishes / teamMatches.length : 0,
      roster,
      history
    });
  });

  api.post("/teams/:id/seed", (req, res) => {
    const teamId = req.params.id;
    const bots = [
      { name: "Alpha", role: "PLAYER", dmg: 520, fin: 2.5, surv: 1200, ast: 1.2 },
      { name: "Bravo", role: "PLAYER", dmg: 480, fin: 1.8, surv: 1100, ast: 2.5 },
      { name: "Charlie", role: "PLAYER", dmg: 610, fin: 3.1, surv: 1350, ast: 0.8 },
      { name: "Delta", role: "PLAYER", dmg: 390, fin: 1.2, surv: 950, ast: 4.2 },
      { name: "Echo", role: "PLAYER", dmg: 550, fin: 2.2, surv: 1280, ast: 1.5 },
      { name: "Foxtrot", role: "PLAYER", dmg: 430, fin: 1.5, surv: 1050, ast: 3.1 },
    ];

    const newPlayers = bots.map(bot => ({
      id: Math.random().toString(36).substring(2, 10),
      teamId,
      name: bot.name,
      role: bot.role,
      status: "ACTIVE",
      avgDmg: bot.dmg,
      avgFin: bot.fin,
      avgSurv: bot.surv,
      avgAst: bot.ast
    }));

    store.players.push(...newPlayers);
    res.json({ message: "6 bots deployed to roster", players: newPlayers });
  });

  app.use("/api", api);

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
