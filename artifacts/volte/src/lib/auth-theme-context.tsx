import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";

export type Theme = "green" | "pink" | "blue";

export type User = {
  id: string;
  name: string;
  avatar: string;
  isGuest?: boolean;
};

interface AppContextType {
  user: User | null;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  loginAsGuest: () => void;
  logout: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<Theme>("green");

  useEffect(() => {
    // Load theme
    const savedTheme = localStorage.getItem("volte-theme") as Theme;
    if (savedTheme && ["green", "pink", "blue"].includes(savedTheme)) {
      setTheme(savedTheme);
    }

    // Load mock user
    const savedUser = localStorage.getItem("volte-user");
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("volte-theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
    if (theme === "green") {
      document.documentElement.removeAttribute("data-theme");
    }
  }, [theme]);

  const loginAsGuest = () => {
    const guestUser: User = {
      id: "guest_" + Math.random().toString(36).substr(2, 9),
      name: "Ospite",
      avatar: "/images/avatar4.png",
      isGuest: true,
    };
    setUser(guestUser);
    localStorage.setItem("volte-user", JSON.stringify(guestUser));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("volte-user");
    if (isSupabaseConfigured && supabase) {
      supabase.auth.signOut();
    }
  };

  return (
    <AppContext.Provider value={{ user, theme, setTheme, loginAsGuest, logout }}>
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
