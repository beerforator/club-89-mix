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
const ThemeContext = createContext({ theme: "light" as Theme, failed: false, change: (_button: HTMLElement, _theme: Theme) => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState(readTheme);
  const [failed, setFailed] = useState(false);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  const [iris] = useState(createThemeIris);
  const intended = useRef(theme);
  useLayoutEffect(()=>()=>iris.stop(),[iris]);
  function change(button: HTMLElement, next: Theme) {
    const previous=intended.current;
    let writeFailed=false;
    try { persistTheme(next); } catch { writeFailed=true; }
    intended.current=next;
    iris.run(button,next,next!==previous,()=>{
      flushSync(()=>{setTheme(next);setFailed(writeFailed)});
    },()=>change(button, previous));
  }
  return <ThemeContext.Provider value={{ theme, failed, change }}>{children}</ThemeContext.Provider>;
}

export function ThemePicker() {
  const { theme, failed, change } = useContext(ThemeContext);
  return <div className="theme-control">
    <div className="theme-picker" role="radiogroup" aria-label="Тема оформления">
      {(["light", "dark"] as const).map((value) => (
        <label key={value}>
          <input type="radio" name="theme" value={value} checked={theme === value}
            aria-label={value === "light" ? "Светлая тема" : "Тёмная тема"}
            onChange={(e) => change(e.currentTarget, value)} />
          <Icon name={value === "light" ? "sun" : "moon"} />
        </label>
      ))}
    </div>
    {failed && <span className="theme-error" role="alert">Не удалось сохранить тему
      <button onClick={(e) => change(e.currentTarget, theme)}>Повторить сохранение темы</button>
    </span>}
  </div>;
}
