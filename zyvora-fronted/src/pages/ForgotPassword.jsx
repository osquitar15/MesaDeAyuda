import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import api from '../services/api';
import { AlertCircle, ChevronRight, KeyRound, MailCheck, ShieldCheck } from 'lucide-react';

// 🚀 Importamos el logo real
import zyvoraLogo from '../assets/logo-zyvora.svg';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState(null);
  const [isError, setIsError] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);
    setIsError(false);

    try {
      const response = await api.post('/auth/forgot-password', { email });
      setMessage(response.data.message || 'Si el correo está registrado, recibirás un enlace de recuperación.');
      setIsSuccess(true);
    } catch (error) {
      setIsError(true);
      setMessage(error.response?.data?.error || 'Ocurrió un error al procesar la solicitud.');
    } finally {
      setIsLoading(false);
    }
  };

  const fadeVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
    exit: { opacity: 0, scale: 0.95, transition: { duration: 0.3 } }
  };

  return (
    <div className="flex min-h-[100dvh] bg-background overflow-x-hidden overflow-y-auto transition-colors duration-300">
      
      {/* 🌌 PANEL IZQUIERDO: Fondo Aurora + Propuesta de Valor */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#030712] items-center justify-center overflow-hidden border-r border-white/10">
        
        {/* Orbes Animados */}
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
          
          {/* Logo homologado */}
          <div className="mb-10 bg-white rounded-3xl p-4 shadow-[0_0_40px_rgba(255,255,255,0.1)] flex items-center justify-center w-32 h-32 border border-white/20">
            <img src={zyvoraLogo} alt="Zyvora Logo" className="w-full h-full object-contain" />
          </div>
          
          <h2 className="text-4xl sm:text-5xl font-bold mb-6 tracking-normal leading-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-white/90">
            Recuperación de acceso.
          </h2>
          <p className="text-white/60 text-lg font-light leading-relaxed mb-12 max-w-md">
            Tranquilo, te ayudaremos a recuperar tu cuenta de forma segura para que continúes gestionando tu operación sin interrupciones.
          </p>

          <div className="grid grid-cols-2 gap-4 w-full">
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
              <KeyRound className="w-6 h-6 text-[#00a2ff] mb-3" />
              <div className="text-2xl font-bold text-white mb-1">Cifrado</div>
              <div className="text-xs text-white/50 font-medium uppercase tracking-wider">Validación Segura</div>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
              <ShieldCheck className="w-6 h-6 text-[#4f46e5] mb-3" />
              <div className="text-2xl font-bold text-white mb-1">Auditoría</div>
              <div className="text-xs text-white/50 font-medium uppercase tracking-wider">Registro de Eventos</div>
            </div>
          </div>
        </div>
      </div>

      {/* ⚪ PANEL DERECHO - Formulario */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center relative p-6 sm:p-12 bg-surface">
        
        {/* Logo visible solo en móvil */}
        <div className="lg:hidden mb-8 flex flex-col items-center">
            <div className="bg-white rounded-3xl p-3 shadow-md w-24 h-24 mb-3 border border-gray-100 flex items-center justify-center overflow-hidden">
               <img src={zyvoraLogo} alt="Zyvora Logo" className="w-full h-full object-contain" />
            </div>
        </div>

        <div className="w-full max-w-[440px]">
          <AnimatePresence mode="wait">
            {isSuccess ? (
              <motion.div 
                key="success"
                variants={fadeVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                className="text-center py-8 space-y-6"
              >
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 20 }}
                  className="w-24 h-24 bg-sla-success-bg text-sla-success rounded-full flex items-center justify-center mx-auto border-4 border-sla-success/20 shadow-lg"
                >
                  <MailCheck className="w-12 h-12" />
                </motion.div>
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold text-foreground">Correo Enviado</h2>
                  <p className="text-muted text-base leading-relaxed">
                    {message} Revisa tu bandeja de entrada o la carpeta de spam para continuar con el proceso.
                  </p>
                </div>
                <Link to="/login" className="block pt-4">
                  <Button className="w-full h-12 bg-gradient-to-r from-[#0b1b3d] to-[#00a2ff] hover:opacity-90 text-white border-0 rounded-xl shadow-lg shadow-[#00a2ff]/20 text-lg font-semibold group transition-all">
                    <span className="flex items-center justify-center">
                      Volver al Inicio de Sesión
                      <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </Button>
                </Link>
              </motion.div>
            ) : (
              <motion.div
                key="form"
                variants={fadeVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                <div className="text-left mb-8">
                  <h2 className="text-3xl font-bold text-foreground tracking-tight">Recuperar Contraseña</h2>
                  <p className="text-muted text-base mt-2">Ingresa tu correo corporativo y te enviaremos instrucciones seguras para restablecer tu acceso.</p>
                </div>

                {isError && message && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-sla-danger-bg border border-sla-danger/20 text-sla-danger rounded-lg flex items-start gap-3 mb-6"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span className="text-sm font-medium">{message}</span>
                  </motion.div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <Input 
                    label="Correo Corporativo" 
                    type="email" 
                    placeholder="usuario@zyvora.com" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required 
                    className="bg-background border-border/60 focus:border-[#00a2ff] focus:ring-[#00a2ff]"
                  />
                  
                  <Button 
                    type="submit" 
                    className="w-full h-12 bg-gradient-to-r from-[#0b1b3d] to-[#00a2ff] hover:opacity-90 text-white border-0 rounded-xl shadow-lg shadow-[#00a2ff]/20 text-lg font-semibold group transition-all mt-4" 
                    isLoading={isLoading}
                  >
                    <span className="flex items-center justify-center">
                      Enviar Enlace de Recuperación
                      <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </Button>
                </form>

                <div className="mt-8 text-center pt-6 border-t border-border">
                  <p className="text-sm text-muted">
                    ¿Recordaste tu contraseña?{' '}
                    <Link to="/login" className="font-semibold text-[#00a2ff] hover:text-[#0b1b3d] dark:hover:text-white transition-colors">
                      Inicia sesión aquí
                    </Link>
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}