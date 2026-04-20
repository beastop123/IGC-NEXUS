import React, { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useTeamStore } from "@/src/store/use-store";
import { auth, db, googleProvider } from "@/src/lib/firebase";
import { signInWithPopup, signOut } from "firebase/auth";
import { doc, getDoc, setDoc, collection, query, where, getDocs } from "firebase/firestore";
import { handleFirestoreError, OperationType, getFriendlyAuthError } from "@/src/lib/error-handler";
import { Shield, Zap, ArrowRight, LogIn, Loader2, AlertCircle, XCircle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function Login() {
  const { user, teamId, setTeam, isInitialized, clearTeam } = useTeamStore();
  const [mode, setMode] = useState<"AUTH" | "ONBOARDING">("AUTH");
  const [onboardingMode, setOnboardingMode] = useState<"JOIN" | "CREATE">("JOIN");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, setLocation] = useLocation();

  // Onboarding Form State
  const [playerName, setPlayerName] = useState("");
  const [inGameName, setInGameName] = useState("");
  const [role, setRole] = useState<"LEADER" | "PLAYER">("PLAYER");
  const [teamName, setTeamName] = useState("");
  const [nexusCode, setNexusCode] = useState("");

  useEffect(() => {
    if (isInitialized && user && !teamId) {
      setMode("ONBOARDING");
    } else if (isInitialized && !user) {
      setMode("AUTH");
    }
  }, [user, teamId, isInitialized]);

  const handleGoogleLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      setError(getFriendlyAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsLoading(true);
    setError(null);

    try {
      let finalTeamId = "";
      let finalTeamName = "";
      let finalRole = role;

      if (onboardingMode === "CREATE") {
        const newTeamId = Math.random().toString(36).substring(2, 10);
        const code = Math.random().toString(36).substring(2, 10).toUpperCase();
        
        const teamData = {
          id: newTeamId,
          name: teamName,
          code: code,
          leaderUid: user.uid,
          createdAt: new Date().toISOString(),
        };

        try {
          await setDoc(doc(db, "teams", newTeamId), teamData);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `teams/${newTeamId}`);
        }
        
        finalTeamId = newTeamId;
        finalTeamName = teamName;
        finalRole = "LEADER";
      } else {
        // JOIN
        let querySnapshot;
        try {
          const q = query(collection(db, "teams"), where("code", "==", nexusCode));
          querySnapshot = await getDocs(q);
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, "teams");
        }
        
        if (querySnapshot.empty) {
          setError("Invalid Nexus Code. Please verify the code with your team leader.");
          setIsLoading(false);
          return;
        }

        const teamDoc = querySnapshot.docs[0];
        finalTeamId = teamDoc.id;
        finalTeamName = teamDoc.data().name;
      }

      // Create/Update User Profile
      try {
        await setDoc(doc(db, "users", user.uid), {
          uid: user.uid,
          email: user.email,
          teamId: finalTeamId,
          playerName,
          inGameName,
          role: finalRole,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }

      setTeam(finalTeamId, finalTeamName, finalRole);
      setLocation("/");
    } catch (err: any) {
      setError(err.message || "Onboarding failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="animate-spin text-white" size={32} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-[var(--color-chart-2)]/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-[var(--color-chart-1)]/10 blur-[120px] pointer-events-none" />
      
      <div className="w-full max-w-md space-y-8 relative z-10">
        <div className="text-center space-y-4">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-white/5 border border-white/10 mb-2 shadow-2xl"
          >
            <Shield size={40} className="text-[var(--color-chart-2)]" strokeWidth={1.5} />
          </motion.div>
          <h1 className="font-sans text-4xl font-bold tracking-tight">IGC Nexus</h1>
          <p className="font-sans text-sm font-medium text-[var(--color-chart-2)]">Operational Intelligence</p>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="p-4 bg-red-500/10 border border-red-500/20 text-red-400 flex items-start gap-3 rounded-xl"
            >
              <XCircle size={16} className="shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-sans text-xs font-bold uppercase tracking-wider">Authentication Error</p>
                <p className="font-sans text-sm leading-relaxed">{error}</p>
              </div>
              <button 
                onClick={() => setError(null)}
                className="ml-auto opacity-50 hover:opacity-100 transition-opacity"
              >
                <AlertCircle size={14} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="nexus-card space-y-6">
          {mode === "AUTH" ? (
            <div className="space-y-6 text-center p-4">
              <div className="space-y-2">
                <h2 className="font-sans text-2xl font-bold tracking-tight">Authentication Required</h2>
                <p className="font-sans text-sm text-muted">Sign in with your Google account to access the Nexus Vault.</p>
              </div>
              <button 
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="nexus-button-primary w-full py-4 mt-8"
              >
                {isLoading ? <Loader2 className="animate-spin" size={18} /> : <LogIn size={18} />}
                Continue with Google
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex bg-white/5 rounded-xl p-1 mb-6">
                <button 
                  onClick={() => setOnboardingMode("JOIN")}
                  className={`flex-1 py-3 font-sans text-sm font-medium rounded-lg transition-all ${onboardingMode === "JOIN" ? "bg-white text-black shadow-sm" : "text-muted hover:text-white"}`}
                >
                  Join Team
                </button>
                <button 
                  onClick={() => setOnboardingMode("CREATE")}
                  className={`flex-1 py-3 font-sans text-sm font-medium rounded-lg transition-all ${onboardingMode === "CREATE" ? "bg-white text-black shadow-sm" : "text-muted hover:text-white"}`}
                >
                  Create Team
                </button>
              </div>

              <form onSubmit={handleOnboarding} className="space-y-5">
                <div className="p-4 bg-white/5 border border-white/5 rounded-xl flex items-center justify-between">
                  <div className="space-y-0.5">
                    <p className="font-sans text-[10px] font-semibold uppercase tracking-wider text-muted">Authenticated As</p>
                    <p className="font-sans text-xs font-medium text-white truncate max-w-[180px]">{user?.email}</p>
                  </div>
                  <button 
                    type="button"
                    onClick={async () => {
                      await signOut(auth);
                      clearTeam();
                      setMode("AUTH");
                    }}
                    className="font-sans text-xs font-medium text-red-400 hover:text-red-300 transition-colors"
                  >
                    Sign Out
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="font-sans text-xs font-semibold text-muted">Real Name</label>
                    <input 
                      type="text" 
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      className="nexus-input"
                      placeholder="e.g. John Doe"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="font-sans text-xs font-semibold text-muted">In-Game Name</label>
                    <input 
                      type="text" 
                      value={inGameName}
                      onChange={(e) => setInGameName(e.target.value)}
                      className="nexus-input"
                      placeholder="e.g. IGC_Ghost"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="font-sans text-xs font-semibold text-muted">Role</label>
                  <select 
                    value={role}
                    onChange={(e) => setRole(e.target.value as any)}
                    className="nexus-input appearance-none"
                  >
                    <option value="PLAYER">PLAYER</option>
                    <option value="LEADER">LEADER</option>
                  </select>
                </div>

                {onboardingMode === "CREATE" ? (
                  <div className="space-y-1">
                    <label className="font-mono text-[9px] uppercase tracking-widest opacity-40">Team Name</label>
                    <input 
                      type="text" 
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      className="nexus-input"
                      required
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="font-mono text-[9px] uppercase tracking-widest opacity-40">Nexus Code</label>
                    <input 
                      type="text" 
                      value={nexusCode}
                      onChange={(e) => setNexusCode(e.target.value.toUpperCase())}
                      className="nexus-input tracking-widest"
                      maxLength={8}
                      required
                    />
                  </div>
                )}

                <button type="submit" disabled={isLoading} className="nexus-button w-full flex items-center justify-center gap-2 group py-4">
                  {isLoading ? <Loader2 className="animate-spin" size={14} /> : (onboardingMode === "JOIN" ? "Establish Connection" : "Initialize Protocol")}
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="text-center">
          <p className="font-mono text-[9px] uppercase tracking-widest opacity-30">
            Secure Terminal v4.2.0 // End-to-End Encryption Active
          </p>
        </div>
      </div>
    </div>
  );
}
