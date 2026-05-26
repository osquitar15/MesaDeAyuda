import { useState, useRef, useEffect } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { Moon, Sun, Laptop } from 'lucide-react';

const ThemeToggleComponent = () => {
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (newTheme) => {
    setTheme(newTheme);
    setIsOpen(false);
  };

  const getIcon = () => {
    if (theme === 'dark') return <Moon className="w-5 h-5" />;
    if (theme === 'light') return <Sun className="w-5 h-5" />;
    return <Laptop className="w-5 h-5" />;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-md hover:bg-muted/20 text-muted hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50"
        aria-label="Seleccionar tema"
      >
        {getIcon()}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-36 bg-surface border border-border rounded-xl shadow-lg shadow-black/5 dark:shadow-black/20 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2">
          <div className="py-1">
            <button
              onClick={() => handleSelect('light')}
              className={`w-full flex items-center gap-2 px-4 py-2 text-sm transition-colors ${theme === 'light' ? 'text-primary bg-primary/5' : 'text-foreground hover:bg-muted/10'}`}
            >
              <Sun className="w-4 h-4" />
              Claro
            </button>
            <button
              onClick={() => handleSelect('dark')}
              className={`w-full flex items-center gap-2 px-4 py-2 text-sm transition-colors ${theme === 'dark' ? 'text-primary bg-primary/5' : 'text-foreground hover:bg-muted/10'}`}
            >
              <Moon className="w-4 h-4" />
              Oscuro
            </button>
            <button
              onClick={() => handleSelect('system')}
              className={`w-full flex items-center gap-2 px-4 py-2 text-sm transition-colors ${theme === 'system' ? 'text-primary bg-primary/5' : 'text-foreground hover:bg-muted/10'}`}
            >
              <Laptop className="w-4 h-4" />
              Sistema
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// 🛡️ MAGIA ENTERPRISE: Exportamos de ambas formas para evitar crashes
export { ThemeToggleComponent as ThemeToggle }; // Para los que usan import { ThemeToggle }
export default ThemeToggleComponent; // Para los que usan import ThemeToggle