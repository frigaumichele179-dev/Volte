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
  const { loginUser, themeMode } = useApp();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "register" | "initial">("initial");

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    return () => {
      if (themeMode === "dark") {
        document.documentElement.classList.add("dark");
      }
    };
  }, [themeMode]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    if (!isSupabaseConfigured || !supabase) {
      toast({
        title: "Configurazione mancante",
        description: "Supabase non è configurato. Aggiungi VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const u = data.user;
        if (!u) throw new Error("Sessione non disponibile");
        const meta = u.user_metadata || {};
        loginUser({
          id: u.id,
          name: meta.name || meta.full_name || email.split("@")[0],
          avatar: meta.avatar_url || "/images/avatar4.png",
        });
        setLocation("/");
      } else {
        const displayName = name.trim() || email.split("@")[0];
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name: displayName } },
        });
        if (error) throw error;
        const u = data.user;
        if (!u) {
          toast({
            title: "Conferma email",
            description: "Controlla la tua casella per confermare la registrazione.",
          });
        } else {
          loginUser({
            id: u.id,
            name: displayName,
            avatar: "/images/avatar4.png",
          });
          setLocation("/");
        }
      }
    } catch (err: any) {
      toast({
        title: "Errore",
        description: err.message || "Autenticazione fallita",
        variant: "destructive",
      });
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
          </div>
        ) : (
          <motion.form
            className="w-full space-y-4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            onSubmit={handleAuth}
          >
            {mode === "register" && (
              <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-gray-700 ml-1">Nome</label>
                <Input
                  type="text"
                  placeholder="Mario Rossi"
                  className="bg-gray-50 border-transparent h-12 rounded-xl focus-visible:ring-primary focus-visible:bg-white text-gray-900"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-[13px] font-medium text-gray-700 ml-1">Email</label>
              <Input
                type="email"
                placeholder="mario@esempio.it"
                className="bg-gray-50 border-transparent h-12 rounded-xl focus-visible:ring-primary focus-visible:bg-white text-gray-900"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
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
