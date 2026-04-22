import { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { useApp } from "@/lib/auth-theme-context";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Zap } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function Login() {
  const [, setLocation] = useLocation();
  const { loginAsGuest } = useApp();
  const { toast } = useToast();
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "register" | "initial">("initial");

  const handleGuest = () => {
    loginAsGuest();
    setLocation("/");
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    
    setIsLoading(true);
    
    try {
      if (isSupabaseConfigured && supabase) {
        let error;
        if (mode === "login") {
          const res = await supabase.auth.signInWithPassword({ email, password });
          error = res.error;
        } else {
          const res = await supabase.auth.signUp({ email, password });
          error = res.error;
        }
        
        if (error) throw error;
        
        // Since we are mocking user data mostly for the demo,
        // we can still fall back to guest if auth somehow lacks a user object
        // but let's just log them in as guest for the UI to work seamlessly
        loginAsGuest();
        setLocation("/");
      } else {
        // Fallback
        loginAsGuest();
        setLocation("/");
      }
    } catch (err: any) {
      toast({
        title: "Errore",
        description: err.message || "Autenticazione fallita",
        variant: "destructive"
      });
      // Fallback anyway for demo
      loginAsGuest();
      setLocation("/");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-6 bg-black relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-primary/20 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 bg-accent/20 rounded-full blur-[100px] pointer-events-none" />
      
      <motion.div 
        className="w-full max-w-sm relative z-10 flex flex-col items-center"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <motion.div 
          className="mb-12 flex flex-col items-center"
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
        >
          <div className="w-20 h-20 bg-primary/10 rounded-2xl border border-primary/30 flex items-center justify-center neon-glow mb-4 rotate-12">
            <Zap className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-5xl font-black text-white tracking-tighter neon-text-glow">VOLTE</h1>
          <p className="text-primary/80 mt-2 font-medium tracking-widest text-sm">ENTRA NEL FLUSSO</p>
        </motion.div>

        {mode === "initial" ? (
          <div className="w-full space-y-4">
            <Button 
              className="w-full h-14 text-lg font-semibold bg-primary hover:bg-primary/90 text-black neon-glow-sm rounded-xl"
              onClick={() => setMode("login")}
            >
              Accedi
            </Button>
            <Button 
              variant="outline"
              className="w-full h-14 text-lg font-semibold border-primary/50 text-primary hover:bg-primary/10 rounded-xl"
              onClick={() => setMode("register")}
            >
              Registrati
            </Button>
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-white/10"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-black px-2 text-muted-foreground">Oppure</span>
              </div>
            </div>
            <Button 
              variant="ghost"
              className="w-full h-14 text-white/70 hover:text-white hover:bg-white/5 rounded-xl"
              onClick={handleGuest}
            >
              Continua come Ospite
            </Button>
          </div>
        ) : (
          <motion.form 
            className="w-full space-y-4 bg-card/50 p-6 rounded-2xl border border-white/5 backdrop-blur-xl"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            onSubmit={handleAuth}
          >
            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80 ml-1">Email</label>
              <Input 
                type="email" 
                placeholder="mario@esempio.it" 
                className="bg-black/50 border-white/10 h-12 rounded-xl focus-visible:ring-primary focus-visible:border-primary"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-white/80 ml-1">Password</label>
              <Input 
                type="password" 
                placeholder="••••••••" 
                className="bg-black/50 border-white/10 h-12 rounded-xl focus-visible:ring-primary focus-visible:border-primary"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            <Button 
              type="submit" 
              className="w-full h-12 mt-4 bg-primary hover:bg-primary/90 text-black font-semibold rounded-xl neon-glow-sm"
              disabled={isLoading}
            >
              {isLoading ? "Attendi..." : mode === "login" ? "Accedi" : "Registrati"}
            </Button>
            <Button 
              type="button"
              variant="ghost" 
              className="w-full mt-2 text-sm text-white/60 hover:text-white"
              onClick={() => setMode("initial")}
            >
              Indietro
            </Button>
          </motion.form>
        )}
      </motion.div>
    </div>
  );
}
