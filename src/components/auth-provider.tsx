import React, { useEffect } from "react";
import { useLocation } from "wouter";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "@/src/lib/firebase";
import { useTeamStore } from "@/src/store/use-store";
import { handleFirestoreError, OperationType } from "@/src/lib/error-handler";
import { Loader2, AlertTriangle } from "lucide-react";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setTeam, clearTeam, setInitialized, isInitialized } = useTeamStore();
  const [location, setLocation] = useLocation();
  const [error, setError] = React.useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        setError(null);
        if (firebaseUser) {
          setUser({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName,
          });

          let userDoc;
          try {
            userDoc = await getDoc(doc(db, "users", firebaseUser.uid));
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
          }

          if (userDoc.exists()) {
            const userData = userDoc.data();
            if (userData.teamId) {
              let teamDoc;
              try {
                teamDoc = await getDoc(doc(db, "teams", userData.teamId));
              } catch (err) {
                handleFirestoreError(err, OperationType.GET, `teams/${userData.teamId}`);
              }

              if (teamDoc.exists()) {
                const teamData = teamDoc.data();
                setTeam(teamData.id, teamData.name, userData.role);
                if (location === "/login") setLocation("/");
              }
            } else {
              if (location !== "/login") setLocation("/login");
            }
          } else {
            if (location !== "/login") setLocation("/login");
          }
        } else {
          setUser(null);
          clearTeam();
          if (location !== "/login") setLocation("/login");
        }
      } catch (err: any) {
        console.error("Auth initialization error:", err);
        setError(err.message || "Failed to initialize secure session.");
      } finally {
        setInitialized(true);
      }
    });

    return () => unsubscribe();
  }, [setUser, setTeam, clearTeam, setInitialized, setLocation, location]);

  if (error) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-500 rounded-lg">
          <AlertTriangle size={32} className="mx-auto mb-2" />
          <h2 className="font-mono text-sm font-bold uppercase tracking-widest">System Failure</h2>
          <p className="text-xs opacity-80 max-w-xs mx-auto mt-2">{error}</p>
        </div>
        <button 
          onClick={() => window.location.reload()}
          className="nexus-button px-6 py-2 text-[10px]"
        >
          Retry Protocol
        </button>
      </div>
    );
  }

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="animate-spin text-accent" size={32} />
      </div>
    );
  }

  return <>{children}</>;
}
