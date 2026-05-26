import { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { AlertCircle, ChevronRight, Eye, EyeOff, ShieldCheck, Activity } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import zyvoraLogo from '../assets/logo-zyvora.svg';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);
    
    const result = await login(email, password);
    
    if (result.success) {
      setIsSuccess(true);
      setTimeout(() => {
        navigate('/dashboard');
      }, 800);
    } else {
      setErrorMsg(result.message); 
      setIsLoading(false); 
    }
  };

  return (
    <div className="relative min-h-[100dvh] flex bg-background overflow-x-hidden overflow-y-auto transition-colors duration-500">
      
      {/* 🌌 PANEL IZQUIERDO: Fondo Aurora + Tu Logo en grande */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#030712] items-center justify-center overflow-hidden border-r border-white/10">
        
        {/* Orbes Animados (Aurora Effect) */}
        <motion.div 
          animate={{ x: [0, 50, 0], y: [0, 30, 0] }}
          transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
          className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[#00a2ff] rounded-full mix-blend-screen filter blur-[120px] opacity-20"
        />
        <motion.div 
          animate={{ x: [0, -40, 0], y: [0, -50, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] bg-[#4f46e5] rounded-full mix-blend-screen filter blur-[150px] opacity-20"
        />

        {/* CSS Grid Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:32px_32px]"></div>

        <div className="relative z-10 flex flex-col items-start w-full max-w-lg px-12">
          
          {/* 🚀 TU LOGO: Sin filtros, más grande y en un panel blanco elegante */}
          <div className="mb-10 bg-white rounded-3xl p-4 shadow-[0_0_40px_rgba(255,255,255,0.1)] flex items-center justify-center w-32 h-32 border border-white/20">
            <img src={zyvoraLogo} alt="Zyvora Logo" className="w-full h-full object-contain" />
          </div>

          <h2 className="text-5xl font-extrabold mb-6 tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white to-white/60">
            Escala tu soporte sin fricción.
          </h2>
          <p className="text-white/60 text-lg font-light leading-relaxed mb-12 max-w-md">
            Zyvora ITSM unifica incidentes, automatiza SLAs y proporciona observabilidad en tiempo real para equipos de alto rendimiento.
          </p>

          <div className="grid grid-cols-2 gap-4 w-full">
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
              <Activity className="w-6 h-6 text-[#00a2ff] mb-3" />
              <div className="text-2xl font-bold text-white mb-1">99.9%</div>
              <div className="text-xs text-white/50 font-medium uppercase tracking-wider">Uptime Garantizado</div>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
              <ShieldCheck className="w-6 h-6 text-[#4f46e5] mb-3" />
              <div className="text-2xl font-bold text-white mb-1">SOC 2</div>
              <div className="text-xs text-white/50 font-medium uppercase tracking-wider">Cumplimiento de Seguridad</div>
            </div>
          </div>
        </div>
      </div>

      {/* ⚪ PANEL DERECHO: Tu diseño original restaurado + Copy mejorado */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 sm:p-12 bg-surface">
        
        {/* Logo visible solo en móvil (Restaurado a tu diseño) */}
        <div className="lg:hidden mb-8 flex flex-col items-center">
            <div className="bg-white rounded-full p-3 shadow-md w-24 h-24 mb-3 border border-gray-100 overflow-hidden flex items-center justify-center">
              <img src={zyvoraLogo} alt="Zyvora Logo" className="w-full h-full object-contain" />
            </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="w-full max-w-md space-y-8"
        >
          <div>
            {/* Copy Mejorado */}
            <h1 className="text-3xl font-bold text-foreground">Acceso al Portal</h1>
            <p className="text-muted mt-2">Ingresa tus credenciales corporativas para continuar</p>
          </div>

          <AnimatePresence>
            {errorMsg && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-xl flex items-center gap-3"
              >
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span className="text-sm font-medium">{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleLogin} className="space-y-6">
            <Input 
              label="Correo Electrónico" 
              type="email" 
              placeholder="admin@zyvora.com" 
              value={email}
              onChange={(e) => setEmail(e.target.value)} 
              required
              className="bg-background border-border/60 focus:border-[#00a2ff] focus:ring-[#00a2ff]"
            />
            
            <div className="space-y-1">
              <div className="flex justify-between">
                <label className="text-sm font-semibold">Contraseña</label>
                <Link to="/forgot-password" disabled={isLoading} className="text-xs text-[#00a2ff] hover:text-[#0b1b3d] dark:hover:text-white transition-colors">
                  ¿Olvidaste tu clave?
                </Link>
              </div>
              <div className="relative">
                <Input 
                  type={showPassword ? "text" : "password"} 
                  placeholder="••••••••" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)} 
                  required
                  className="bg-background border-border/60 focus:border-[#00a2ff] focus:ring-[#00a2ff] pr-10"
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)} 
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition-colors focus:outline-none"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Tu Botón Original Restaurado */}
            <Button 
              type="submit" 
              className="w-full h-12 bg-gradient-to-r from-[#0b1b3d] to-[#00a2ff] hover:opacity-90 text-white border-0 rounded-xl shadow-lg shadow-[#00a2ff]/20 text-lg font-semibold group transition-all" 
              isLoading={isLoading}
            >
              <span className="flex items-center justify-center">
                Entrar al sistema
                <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </span>
            </Button>
          </form>

          <p className="text-center text-sm text-muted">
            ¿Nuevo en Zyvora? <Link to="/register" className="text-[#00a2ff] font-bold hover:text-[#0b1b3d] dark:hover:text-white transition-colors">Solicita acceso empresarial</Link>
          </p>
        </motion.div>
      </div>

      {/* 🚀 TU ANIMACIÓN DE EXPANSIÓN ORIGINAL */}
      <AnimatePresence>
        {isSuccess && (
          <motion.div 
            initial={{ clipPath: 'circle(0% at 50% 50%)' }}
            animate={{ clipPath: 'circle(150% at 50% 50%)' }}
            transition={{ duration: 0.8, ease: "easeInOut" }}
            className="fixed inset-0 z-[100] bg-[#0b1b3d] flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 1 }}
              animate={{ scale: 5, opacity: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="bg-white rounded-full p-4 w-32 h-32 flex items-center justify-center">
                 <img src={zyvoraLogo} alt="Zyvora Logo" className="w-full h-full object-contain" />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}