import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import api from '../services/api';
import { Eye, EyeOff, CheckCircle2, AlertCircle, ShieldCheck, ChevronRight, XCircle, Activity, Loader2 } from 'lucide-react';

import zyvoraLogo from '../assets/logo-zyvora.svg';

export default function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const tokenParam = searchParams.get('token');
  const emailParam = searchParams.get('email');
  const isEmailInvite = !!(tokenParam && emailParam);
  
  // 🛡️ Estados de validación del token (Pre-flight check)
  const [isCheckingToken, setIsCheckingToken] = useState(isEmailInvite);
  const [tokenError, setTokenError] = useState('');
  const [validatedRole, setValidatedRole] = useState(null);

  // 🛡️ Estado para validación estricta de nombre
  const [nameError, setNameError] = useState('');
  
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    invitation_code: ''
  });
  
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false); 
  const [isSuccess, setIsSuccess] = useState(false); 

  // 🛡️ PRE-FLIGHT CHECK: Validar el enlace con el backend antes de mostrar el formulario
  useEffect(() => {
    const validateLink = async () => {
      if (!isEmailInvite) {
        setIsCheckingToken(false);
        return;
      }

      try {
        const response = await api.get(`/auth/invitations/validate?token=${tokenParam}&email=${emailParam}`);
        setValidatedRole(response.data.role);
        
        // Si es válido, precargamos los datos
        setFormData(prev => ({
          ...prev,
          email: emailParam,
          invitation_code: tokenParam 
        }));
      } catch (err) {
        setTokenError(err.response?.data?.error || "El enlace de invitación es inválido o ha expirado.");
      } finally {
        setIsCheckingToken(false);
      }
    };

    validateLink();
  }, [tokenParam, emailParam, isEmailInvite]);

  const criteria = [
    { label: '8+ caracteres', test: (p) => p.length >= 8 },
    { label: 'Al menos una mayúscula', test: (p) => /[A-Z]/.test(p) },
    { label: 'Al menos una minúscula', test: (p) => /[a-z]/.test(p) },
    { label: 'Al menos un número', test: (p) => /\d/.test(p) },
    { label: 'Al menos un símbolo (!@#$%^&*)', test: (p) => /[^A-Za-z0-9]/.test(p) }, 
  ];

  const getPasswordStatus = (pass) => {
    if (!pass) return { score: 0, color: '#e5e7eb', text: '', textColor: '#6b7280' };

    const metCriteriaCount = criteria.filter(c => c.test(pass)).length;
    
    if (metCriteriaCount <= 2) return { score: metCriteriaCount, color: '#ef4444', text: 'Seguridad Crítica', textColor: '#ef4444' };
    if (metCriteriaCount === 3) return { score: metCriteriaCount, color: '#f59e0b', text: 'Seguridad Media', textColor: '#f59e0b' };
    if (metCriteriaCount === 4) return { score: metCriteriaCount, color: '#00a2ff', text: 'Casi Segura', textColor: '#00a2ff' };
    return { score: metCriteriaCount, color: '#22c55e', text: 'Fuerte y Segura (OWASP Compliant)', textColor: '#22c55e' };
  };

  const pwdStatus = getPasswordStatus(formData.password);
  const isPasswordStrong = pwdStatus.score === 5;

  const passwordsMatch = formData.password && formData.confirmPassword && formData.password === formData.confirmPassword;
  const showMatchError = formData.confirmPassword.length > 0 && !passwordsMatch;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (nameError || !formData.username.trim()) {
      return setError('Por favor, ingresa un nombre válido.');
    }

    if (!passwordsMatch) {
      return setError('Las contraseñas no coinciden.');
    }
    
    if (!isPasswordStrong) {
       return setError('La contraseña no cumple con los requisitos de seguridad corporativa.');
    }

    setIsLoading(true);
    try {
      await api.post('/auth/register', {
        username: formData.username,
        email: formData.email,
        password: formData.password,
        invitation_code: formData.invitation_code
      });
      setIsSuccess(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al registrar usuario en el sistema.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'username') {
      const isValidName = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]*$/.test(value);
      
      if (!isValidName && value.length > 0) {
        setNameError('Solo se permiten letras y espacios.');
        return; 
      } else {
        setNameError('');
      }
    }

    setFormData({ ...formData, [name]: value });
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
          
          <div className="mb-10 bg-white rounded-3xl p-4 shadow-[0_0_40px_rgba(255,255,255,0.1)] flex items-center justify-center w-32 h-32 border border-white/20">
            <img src={zyvoraLogo} alt="Zyvora Logo" className="w-full h-full object-contain" />
          </div>
          
          <h2 className="text-4xl sm:text-5xl font-bold mb-6 tracking-normal leading-tight text-transparent bg-clip-text bg-gradient-to-r from-white to-white/90">
            Seguridad y control <br />desde el primer día.
          </h2>
          <p className="text-white/60 text-lg font-light leading-relaxed mb-12 max-w-md">
            Integra a tu equipo en un entorno ITSM diseñado para alta concurrencia, bases de datos resilientes y cifrado extremo.
          </p>

          <div className="grid grid-cols-2 gap-4 w-full">
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
              <ShieldCheck className="w-6 h-6 text-[#00a2ff] mb-3" />
              <div className="text-2xl font-bold text-white mb-1">OWASP</div>
              <div className="text-xs text-white/50 font-medium uppercase tracking-wider">Protocolos Estrictos</div>
            </div>
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
              <Activity className="w-6 h-6 text-[#4f46e5] mb-3" />
              <div className="text-2xl font-bold text-white mb-1">RBAC</div>
              <div className="text-xs text-white/50 font-medium uppercase tracking-wider">Control de Accesos</div>
            </div>
          </div>
        </div>
      </div>

      {/* ⚪ PANEL DERECHO - Lógica Condicional de Vistas */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center relative p-6 sm:p-12 bg-surface">
        
        <div className="lg:hidden mb-8 flex flex-col items-center">
            <div className="bg-white rounded-3xl p-3 shadow-md w-24 h-24 mb-3 border border-gray-100 flex items-center justify-center overflow-hidden">
               <img src={zyvoraLogo} alt="Zyvora Logo" className="w-full h-full object-contain" />
            </div>
        </div>

        <div className="w-full max-w-[440px]">
          <AnimatePresence mode="wait">
            
            {/* VISTA 1: CARGANDO PRE-FLIGHT CHECK */}
            {isCheckingToken ? (
              <motion.div key="loading" variants={fadeVariants} initial="hidden" animate="visible" exit="exit" className="text-center py-12">
                <Loader2 className="w-12 h-12 text-[#00a2ff] animate-spin mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-foreground">Validando enlace seguro...</h2>
                <p className="text-muted mt-2">Verificando criptografía y expiración</p>
              </motion.div>
            ) : 

            /* VISTA 2: ERROR DE TOKEN (Expirado/Usado/Inválido) */
            tokenError ? (
              <motion.div key="error" variants={fadeVariants} initial="hidden" animate="visible" exit="exit" className="text-center py-8">
                <div className="w-20 h-20 bg-sla-danger-bg text-sla-danger rounded-full flex items-center justify-center mx-auto mb-6">
                  <XCircle className="w-10 h-10" />
                </div>
                <h2 className="text-2xl font-bold text-foreground mb-3">Acceso Denegado</h2>
                <p className="text-muted mb-8">{tokenError}</p>
                <Link to="/login">
                  <Button className="w-full h-12 bg-surface border border-border text-foreground hover:bg-background">
                    Volver al inicio
                  </Button>
                </Link>
              </motion.div>
            ) : 

            /* VISTA 3: ÉXITO AL REGISTRARSE */
            isSuccess ? (
              <motion.div 
                key="success" variants={fadeVariants} initial="hidden" animate="visible" exit="exit"
                className="text-center py-8 space-y-6"
              >
                <motion.div 
                  initial={{ scale: 0 }} animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 20 }}
                  className="w-24 h-24 bg-sla-success-bg text-sla-success rounded-full flex items-center justify-center mx-auto border-4 border-sla-success/20 shadow-lg"
                >
                  <CheckCircle2 className="w-12 h-12" />
                </motion.div>
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold text-foreground">¡Cuenta Creada!</h2>
                  <p className="text-muted text-base leading-relaxed">
                    Tu cuenta corporativa ha sido registrada exitosamente. Ya puedes acceder al panel de control ITSM.
                  </p>
                </div>
                <Link to="/login" className="block pt-4">
                  <Button className="w-full h-12 bg-gradient-to-r from-[#0b1b3d] to-[#00a2ff] hover:opacity-90 text-white border-0 rounded-xl shadow-lg shadow-[#00a2ff]/20 text-lg font-semibold group transition-all">
                    <span className="flex items-center justify-center">
                      Ir a Iniciar Sesión
                      <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </Button>
                </Link>
              </motion.div>
            ) : 

            /* VISTA 4: FORMULARIO DE REGISTRO */
            (
              <motion.div key="form" variants={fadeVariants} initial="hidden" animate="visible" exit="exit">
                <div className="text-left mb-8">
                  <h2 className="text-3xl font-bold text-foreground tracking-tight">Registro Corporativo</h2>
                  <p className="text-muted text-base mt-2">Crea tu perfil de acceso para la plataforma</p>
                  
                  {/* Badge de Rol Validado Dinámico */}
                  {validatedRole && (
                    <div className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-sla-success-bg text-sla-success text-xs font-bold border border-sla-success/20 uppercase tracking-wide">
                        <CheckCircle2 className="w-4 h-4" /> Invitación verificada: {validatedRole}
                    </div>
                  )}
                </div>

                {error && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-sla-danger-bg border border-sla-danger/20 text-sla-danger rounded-lg flex items-start gap-3 mb-6"
                  >
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                    <span className="text-sm font-medium">{error}</span>
                  </motion.div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-1">
                    <Input 
                      label="Nombre Completo" name="username" placeholder="Ej. Juan Pérez" 
                      value={formData.username} onChange={handleChange} required 
                      className={nameError ? "border-sla-danger focus:ring-sla-danger bg-background" : "bg-background border-border/60 focus:border-[#00a2ff] focus:ring-[#00a2ff]"}
                    />
                    {nameError && <p className="text-xs text-sla-danger mt-1">{nameError}</p>}
                  </div>
                  
                  <Input 
                    label="Correo Corporativo" type="email" name="email" placeholder="juan@empresa.com" 
                    value={formData.email} onChange={handleChange} required 
                    disabled={isEmailInvite} 
                    className={isEmailInvite ? "bg-muted/10 border-border/40 text-muted cursor-not-allowed shadow-none" : "bg-background border-border/60 focus:border-[#00a2ff] focus:ring-[#00a2ff]"}
                  />
                  
                  <div className="relative space-y-2">
                    <Input 
                      label="Contraseña" type={showPassword ? "text" : "password"} name="password" placeholder="••••••••" 
                      value={formData.password} onChange={handleChange} required 
                      className="bg-background border-border/60 focus:border-[#00a2ff] focus:ring-[#00a2ff] pr-10"
                    />
                    <button 
                      type="button" onClick={() => setShowPassword(!showPassword)} 
                      className="absolute right-3 top-9 text-muted hover:text-foreground transition-colors focus:outline-none"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>

                    <AnimatePresence>
                        {formData.password && (
                        <motion.div 
                            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                            className="space-y-3 pt-1"
                        >
                            <div className="h-1.5 w-full bg-border/50 rounded-full overflow-hidden">
                                <div 
                                    className="h-full transition-all duration-500 ease-out rounded-full"
                                    style={{ 
                                        width: `${(pwdStatus.score / 5) * 100}%`, 
                                        backgroundColor: pwdStatus.color 
                                    }}
                                />
                            </div>
                            
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-semibold" style={{ color: pwdStatus.textColor }}>
                                    {pwdStatus.text}
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-1 border-t border-border/50 mt-2">
                                {criteria.map((criterion, index) => {
                                    const isMet = criterion.test(formData.password);
                                    return (
                                        <div key={index} className="flex items-center gap-2">
                                            {isMet ? (
                                                <CheckCircle2 className="w-4 h-4 text-sla-success" />
                                            ) : (
                                                <XCircle className="w-4 h-4 text-sla-danger" />
                                            )}
                                            <span className={`text-xs ${isMet ? 'text-muted' : 'text-foreground/70'}`}>
                                                {criterion.label}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </motion.div>
                        )}
                    </AnimatePresence>
                  </div>

                  <div className="relative pt-2">
                    <Input 
                      label="Confirmar Contraseña" type={showPassword ? "text" : "password"} name="confirmPassword" placeholder="••••••••" 
                      value={formData.confirmPassword} onChange={handleChange} required 
                      className={`bg-background border-border/60 focus:border-[#00a2ff] focus:ring-[#00a2ff] pr-10 ${showMatchError ? "border-sla-danger focus:ring-sla-danger" : ""}`}
                    />
                    {formData.confirmPassword && (
                      <div className="absolute right-3 top-11">
                        {passwordsMatch ? (
                          <CheckCircle2 className="w-5 h-5 text-sla-success" />
                        ) : (
                          <XCircle className="w-5 h-5 text-sla-danger" />
                        )}
                      </div>
                    )}
                  </div>
                  
                  <AnimatePresence>
                    {!isEmailInvite ? (
                      <motion.div 
                        initial={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="pt-2"
                      >
                        <Input 
                          label="Código de Invitación / Licencia Corporate" name="invitation_code" 
                          value={formData.invitation_code} onChange={handleChange} required 
                          placeholder="Ej. ZYV-ENT-2024" 
                          className="bg-background border-border/60 focus:border-[#00a2ff] focus:ring-[#00a2ff]"
                        />
                      </motion.div>
                    ) : (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        className="p-3 bg-surface border border-border/50 rounded-xl flex items-center gap-2 text-xs text-muted mt-2 shadow-sm"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#00a2ff]" />
                        <span>Licencia verificada mediante token criptográfico seguro.</span>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <Button 
                    type="submit" 
                    disabled={isLoading || !passwordsMatch || !isPasswordStrong || nameError}
                    className="w-full h-12 bg-gradient-to-r from-[#0b1b3d] to-[#00a2ff] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed text-white border-0 rounded-xl shadow-lg shadow-[#00a2ff]/20 text-lg font-semibold group transition-all mt-4" 
                    isLoading={isLoading}
                  >
                    <span className="flex items-center justify-center">
                      Completar Registro
                      <ChevronRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                    </span>
                  </Button>
                </form>

                <div className="mt-8 text-center pt-6 border-t border-border">
                  <p className="text-sm text-muted">
                    ¿Ya tienes una cuenta en tu organización?{' '}
                    <Link to="/login" className="font-semibold text-primary hover:text-primary/80 transition-colors">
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