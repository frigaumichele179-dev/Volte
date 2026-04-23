import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";
import { fetchBlocked, addBlock, removeBlock, subscribeBlocked } from "./blocked";

export type Theme = "green" | "pink" | "blue";
export type ThemeMode = "light" | "dark";

export type User = {
  id: string;
  name: string;
  avatar: string;
};

interface AppContextType {
  user: User | null;
  theme: Theme;
  themeMode: ThemeMode;
  blockedIds: string[];
  setTheme: (theme: Theme) => void;
  setThemeMode: (mode: ThemeMode) => void;
  updateUserAvatar: (avatar: string) => void;
  blockUser: (id: string) => Promise<void>;
  unblockUser: (id: string) => Promise<void>;
  isBlocked: (id: string) => boolean;
  loginUser: (u: User) => void;
  logout: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const DEFAULT_AVATAR = "/images/avatar4.png";

function userFromSession(session: any): User | null {
  const u = session?.user;
  if (!u) return null;
  const meta = u.user_metadata || {};
  const name =
    meta.name ||
    meta.full_name ||
    (typeof u.email === "string" ? u.email.split("@")[0] : "Utente");
  return {
    id: u.id,
    name,
    avatar: meta.avatar_url || DEFAULT_AVATAR,
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<Theme>("green");
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");
  const [blockedIds, setBlockedIds] = useState<string[]>([]);

  useEffect(() => {
    const savedTheme = localStorage.getItem("volte-theme") as Theme;
    if (savedTheme && ["green", "pink", "blue"].includes(savedTheme)) {
      setTheme(savedTheme);
    }

    const savedMode = localStorage.getItem("volte-theme-mode") as ThemeMode;
    if (savedMode && ["light", "dark"].includes(savedMode)) {
      setThemeMode(savedMode);
    }

    const savedUser = localStorage.getItem("volte-user");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {}
    }

    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data }) => {
        const u = userFromSession(data.session);
        if (u) {
          setUser(u);
          localStorage.setItem("volte-user", JSON.stringify(u));
        }
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        const u = userFromSession(session);
        if (u) {
          setUser(u);
          localStorage.setItem("volte-user", JSON.stringify(u));
        } else {
          setUser(null);
          localStorage.removeItem("volte-user");
        }
      });
      return () => {
        sub.subscription.unsubscribe();
      };
    }
  }, []);

  // Cache locale per i bloccati legata all'utente corrente.
  useEffect(() => {
    if (!user?.id) {
      setBlockedIds([]);
      return;
    }
    const cacheKey = `volte-blocked-${user.id}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) setBlockedIds(parsed);
      } catch {}
    }

    let cancelled = false;
    const refresh = async () => {
      const ids = await fetchBlocked(user.id);
      if (cancelled) return;
      setBlockedIds(ids);
      localStorage.setItem(cacheKey, JSON.stringify(ids));
    };
    refresh();
    const unsub = subscribeBlocked(user.id, refresh);
    return () => {
      cancelled = true;
      unsub();
    };
  }, [user?.id]);

  const blockUser = async (id: string) => {
    if (!user?.id || blockedIds.includes(id) || id === user.id) return;
    const next = [...blockedIds, id];
    setBlockedIds(next);
    localStorage.setItem(`volte-blocked-${user.id}`, JSON.stringify(next));
    await addBlock(user.id, id);
  };

  const unblockUser = async (id: string) => {
    if (!user?.id) return;
    const next = blockedIds.filter((b) => b !== id);
    setBlockedIds(next);
    localStorage.setItem(`volte-blocked-${user.id}`, JSON.stringify(next));
    await removeBlock(user.id, id);
  };

  const isBlocked = (id: string) => blockedIds.includes(id);

  useEffect(() => {
    localStorage.setItem("volte-theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
    if (theme === "green") {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("volte-theme-mode", themeMode);
    if (themeMode === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [themeMode]);

  const updateUserAvatar = (avatar: string) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, avatar };
      localStorage.setItem("volte-user", JSON.stringify(updated));
      return updated;
    });
  };

  const loginUser = (u: User) => {
    setUser(u);
    localStorage.setItem("volte-user", JSON.stringify(u));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("volte-user");
    if (isSupabaseConfigured && supabase) {
      supabase.auth.signOut();
    }
  };

  return (
    <AppContext.Provider value={{ user, theme, themeMode, blockedIds, setTheme, setThemeMode, updateUserAvatar, blockUser, unblockUser, isBlocked, loginUser, logout }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
