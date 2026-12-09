import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createThemeIris } from "./theme-iris";
import { Icon } from "./ui";

export type Theme = "dark" | "light";
const KEY = "club89-theme-v1";
export function readTheme(): Theme {
  try { return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; }
  catch { return "light"; }
}
export function persistTheme(theme: Theme) { localStorage.setItem(KEY, theme); }
const ThemeContext = createContext({ theme: "light" as Theme, failed: false, change: (_button: HTMLButtonElement) => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState(readTheme);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const [iris] = useState(createThemeIris);
  const intended = useRef({theme, failed});
  useLayoutEffect(()=>()=>iris.stop(),[iris]);
  function change(button: HTMLButtonElement) {
    const previous=intended.current;
    const next=previous.failed ? previous.theme : previous.theme==="dark" ? "light" : "dark";
    let writeFailed=false;
    try { persistTheme(next); } catch { writeFailed=true; }
    intended.current={theme:next,failed:writeFailed};
    iris.run(button,next,next!==previous.theme,()=>{
      flushSync(()=>{setTheme(next);setFailed(writeFailed)});
    },()=>change(button));
  }
  return <ThemeContext.Provider value={{ theme, failed, change }}>{children}</ThemeContext.Provider>;
}

export function ThemeButton() {
  const { theme, failed, change } = useContext(ThemeContext);
  return <div className="theme-control">
    <button className="icon-button" onClick={e=>change(e.currentTarget)} aria-label={failed ? "Повторить сохранение темы" : theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"}>
      <Icon name={theme === "dark" ? "sun" : "moon"} />
    </button>
    {failed && <span className="theme-error" role="alert">Не удалось сохранить тему</span>}
  </div>;
}
