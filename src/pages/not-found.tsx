import { Link } from "wouter";
import { AlertTriangle, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center space-y-6">
      <div className="p-6 bg-red-50 text-red-600 border border-red-100">
        <AlertTriangle size={48} strokeWidth={1} />
      </div>
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tighter uppercase">404: Node Not Found</h1>
        <p className="font-mono text-xs uppercase tracking-widest opacity-40">The requested coordinate does not exist in the Nexus.</p>
      </div>
      <Link 
        href="/"
        className="nexus-button flex items-center gap-2"
      >
        <ArrowLeft size={14} />
        Return to Dashboard
      </Link>
    </div>
  );
}
