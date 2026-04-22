import { useState, useEffect } from "react";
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
  const { loginAsGuest, themeMode } = useApp();
  const { toast } = useToast();
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "register" | "initial">("initial");

  // Force light mode on login screen
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    return () => {
      // Restore theme on unmount
      if (themeMode === "dark") {
        document.documentElement.classList.add("dark");
      }
    };
  }, [themeMode]);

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
        
        loginAsGuest();
        setLocation("/");
      } else {
        loginAsGuest();
        setLocation("/");
      }
    } catch (err: any) {
      toast({
        title: "Errore",
        description: err.message || "Autenticazione fallita",
        variant: "destructive"
      });
      loginAsGuest();
      setLocation("/");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-6 bg-white relative">
      <motion.div 
        className="w-full max-w-sm flex flex-col items-center"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <motion.div 
          className="mb-12 flex flex-col items-center"
          animate={{ scale: [1, 1.02, 1] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
        >
          <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mb-4 shadow-sm text-white">
            <Zap className="w-8 h-8" fill="currentColor" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Volte</h1>
          <p className="text-gray-500 mt-2 font-medium text-sm">Messaggi, storie e dirette.</p>
        </motion.div>

        {mode === "initial" ? (
          <div className="w-full space-y-3">
            <Button 
              className="w-full h-12 text-[16px] font-semibold bg-primary hover:bg-primary/90 text-white rounded-xl shadow-none"
              onClick={() => setMode("login")}
            >
              Accedi
            </Button>
            <Button 
              variant="ghost"
              className="w-full h-12 text-[16px] font-semibold text-gray-700 hover:bg-gray-100 rounded-xl"
              onClick={() => setMode("register")}
            >
              Registrati
            </Button>
            <Button 
              variant="ghost"
              className="w-full h-12 mt-4 text-[14px] text-gray-400 hover:text-gray-600 hover:bg-transparent rounded-xl"
              onClick={handleGuest}
            >
              Continua come Ospite
            </Button>
          </div>
        ) : (
          <motion.form 
            className="w-full space-y-4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            onSubmit={handleAuth}
          >
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-700 ml-1">Email</label>
              <Input 
                type="email" 
                placeholder="mario@esempio.it" 
                className="bg-gray-50 border-transparent h-12 rounded-xl focus-visible:ring-primary focus-visible:bg-white text-gray-900"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-700 ml-1">Password</label>
              <Input 
                type="password" 
                placeholder="••••••••" 
                className="bg-gray-50 border-transparent h-12 rounded-xl focus-visible:ring-primary focus-visible:bg-white text-gray-900"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            <Button 
              type="submit" 
              className="w-full h-12 mt-6 bg-primary hover:bg-primary/90 text-white font-semibold rounded-xl shadow-none"
              disabled={isLoading}
            >
              {isLoading ? "Attendi..." : mode === "login" ? "Accedi" : "Registrati"}
            </Button>
            <Button 
              type="button"
              variant="ghost" 
              className="w-full mt-2 text-sm text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl"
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
