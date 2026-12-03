/**
 * Tema claro/escuro. A preferência fica no localStorage ("system" = segue o sistema).
 * O script de inicialização roda no <head> antes da pintura, para não piscar o tema errado.
 */
export type ThemePref = "system" | "light" | "dark";

const THEME_KEY = "rumo-theme";

export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_KEY)};var m=window.matchMedia("(prefers-color-scheme: light)");function a(){var p=null;try{p=localStorage.getItem(k)}catch(e){}var t=p==="light"||p==="dark"?p:(m.matches?"light":"dark");document.documentElement.dataset.theme=t}a();m.addEventListener("change",a);window.__rumoApplyTheme=a}catch(e){}})();`;

export function readThemePref(): ThemePref {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export function setThemePref(pref: ThemePref): void {
  try {
    if (pref === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Sem storage (aba privada etc.): aplica só nesta visita.
    document.documentElement.dataset.theme =
      pref === "system" ? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : pref;
    return;
  }
  (window as unknown as { __rumoApplyTheme?: () => void }).__rumoApplyTheme?.();
}
