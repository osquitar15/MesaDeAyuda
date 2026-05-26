import { createContext, useContext, useEffect, useState } from 'react';

const ThemeContext = createContext(undefined);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => {
    return localStorage.getItem('zyvora-theme') || 'system';
  });

  // 1. Aplicador de Tema Local
  useEffect(() => {
    const root = window.document.documentElement;
    
    const applyTheme = (themeValue) => {
      root.classList.remove('light', 'dark');

      if (themeValue === 'system') {
        const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        root.classList.add(systemTheme);
        return;
      }

      root.classList.add(themeValue);
    };

    applyTheme(theme);

    // Listener para reaccionar en tiempo real al SO
    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => applyTheme('system');
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [theme]);

  // 🚀 NUEVO: Sincronización entre Pestañas (Cross-tab Sync)
  useEffect(() => {
    const handleStorage = (event) => {
      // Si otra pestaña cambia el valor en localStorage, actualizamos el estado aquí
      if (event.key === 'zyvora-theme') {
        setThemeState(event.newValue || 'system');
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setTheme = (newTheme) => {
    localStorage.setItem('zyvora-theme', newTheme);
    setThemeState(newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme debe ser usado dentro de un ThemeProvider');
  }
  return context;
};