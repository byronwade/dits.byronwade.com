import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type Theme = "light" | "dark" | "system";
type ThemeContextValue = { theme: Theme; resolvedTheme: "light" | "dark"; setTheme: (theme: Theme) => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Runs before hydration to default new visits to Darkroom mode without a flash. */
export const themeScript = `(()=>{try{const t=localStorage.getItem('theme');document.documentElement.classList.toggle('dark',t==='light'?false:t==='system'?matchMedia('(prefers-color-scheme: dark)').matches:true)}catch{document.documentElement.classList.add('dark')}})()`;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, updateTheme] = useState<Theme>("dark");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("dark");
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      let saved: string | null = null;
      try { saved = localStorage.getItem("theme"); } catch { /* Storage can be disabled. */ }
      const value: Theme = saved === "light" || saved === "dark" || saved === "system" ? saved : "dark";
      const resolved = value === "system" ? (media.matches ? "dark" : "light") : value;
      updateTheme(value);
      setResolvedTheme(resolved);
      document.documentElement.classList.toggle("dark", resolved === "dark");
    };
    apply();
    media.addEventListener("change", apply);
    window.addEventListener("storage", apply);
    return () => { media.removeEventListener("change", apply); window.removeEventListener("storage", apply); };
  }, []);
  const setTheme = useCallback((value: Theme) => {
    try { localStorage.setItem("theme", value); } catch { /* Keep the current session usable. */ }
    const resolved = value === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : value;
    updateTheme(value);
    setResolvedTheme(resolved);
    document.documentElement.classList.toggle("dark", resolved === "dark");
  }, []);
  return <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme requires ThemeProvider");
  return context;
}
