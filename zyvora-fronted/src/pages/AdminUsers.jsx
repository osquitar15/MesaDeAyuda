 import { useState, useEffect, useContext } from 'react';

import { Link, useNavigate } from 'react-router-dom';

import { AuthContext } from '../context/AuthContext';

import { Button } from '../components/ui/Button';

import { Input } from '../components/ui/Input';

import { ThemeToggle } from '../components/ui/ThemeToggle';

import api from '../services/api';


export default function AdminUsers() {

  const { user } = useContext(AuthContext);

  const navigate = useNavigate();


  const [users, setUsers] = useState([]);

  const [isLoading, setIsLoading] = useState(true);

  const [errorMsg, setErrorMsg] = useState(null);


  // Estados para el Modal de Edición

  const [editingUser, setEditingUser] = useState(null);

  const [editFormData, setEditFormData] = useState({ username: '', email: '', role: '', is_active: true });

  const [isSaving, setIsSaving] = useState(false);


  // Estados para el Modal de Reseteo de Contraseña

  const [resetUser, setResetUser] = useState(null);

  const [newPassword, setNewPassword] = useState('');

  const [isResetting, setIsResetting] = useState(false);


  // Protección de ruta y carga de datos

  useEffect(() => {

    if (user && user.role !== 'admin') {

      navigate('/dashboard'); // Si entra un metiche que no es admin, lo sacamos

      return;

    }


    const fetchUsers = async () => {

      try {

        const response = await api.get('/admin/users');

        setUsers(response.data.users);

      } catch (error) {

        setErrorMsg('Error al cargar la lista de usuarios.');

      } finally {

        setIsLoading(false);

      }

    };


    if (user) fetchUsers();

  }, [user, navigate]);


  // --- LÓGICA DE EDICIÓN ---

  const openEditModal = (u) => {

    setEditingUser(u);

    setEditFormData({ username: u.username, email: u.email, role: u.role, is_active: u.is_active });

  };


  const handleUpdateUser = async (e) => {

    e.preventDefault();

    setIsSaving(true);

    try {

      const res = await api.put(`/admin/users/${editingUser.id}`, editFormData);

      // Actualizamos la tabla local sin recargar la página

      setUsers(users.map(u => u.id === editingUser.id ? res.data.user : u));

      setEditingUser(null);

    } catch (error) {

      alert(error.response?.data?.error || "Error al actualizar usuario");

    } finally {

      setIsSaving(false);

    }

  };


  // --- LÓGICA DE CONTRASEÑA ---

  const handleResetPassword = async (e) => {

    e.preventDefault();

    setIsResetting(true);

    try {

      await api.put(`/admin/users/${resetUser.id}/reset-password`, { new_password: newPassword });

      alert("Contraseña actualizada exitosamente");

      setResetUser(null);

      setNewPassword('');

    } catch (error) {

      alert(error.response?.data?.error || "Error al resetear la contraseña");

    } finally {

      setIsResetting(false);

    }

  };


  if (isLoading) return <div className="text-center mt-20 dark:text-white animate-pulse">Cargando usuarios...</div>;

  if (errorMsg) return <div className="text-center mt-20 text-red-500">{errorMsg}</div>;


  return (

    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-300 py-12 px-4 flex flex-col items-center">

     

      <div className="w-full max-w-6xl flex justify-between items-center mb-8">

        <Link to="/dashboard" className="text-indigo-600 dark:text-indigo-400 hover:underline font-medium">

          &larr; Volver al Dashboard

        </Link>

        <ThemeToggle />

      </div>


      <div className="w-full max-w-6xl bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">

        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Gestión de Usuarios</h2>


        {/* TABLA DE USUARIOS */}

        <div className="overflow-x-auto">

          <table className="w-full text-left border-collapse">

            <thead>

              <tr className="border-b border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 text-sm uppercase tracking-wider">

                <th className="py-3 px-4">ID</th>

                <th className="py-3 px-4">Usuario</th>

                <th className="py-3 px-4">Rol</th>

                <th className="py-3 px-4">Estado</th>

                <th className="py-3 px-4 text-right">Acciones</th>

              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">

              {users.map(u => (

                <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">

                  <td className="py-4 px-4 text-gray-900 dark:text-white font-medium">#{u.id}</td>

                  <td className="py-4 px-4">

                    <p className="text-gray-900 dark:text-white font-semibold">{u.username}</p>

                    <p className="text-xs text-gray-500">{u.email}</p>

                  </td>

                  <td className="py-4 px-4">

                    <span className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${

                      u.role === 'admin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400' :

                      u.role === 'tech' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400' :

                      'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'

                    }`}>

                      {u.role}

                    </span>

                  </td>

                  <td className="py-4 px-4">

                    {u.is_active ? (

                      <span className="text-green-600 dark:text-green-400 font-medium text-sm flex items-center gap-1">🟢 Activo</span>

                    ) : (

                      <span className="text-red-600 dark:text-red-400 font-medium text-sm flex items-center gap-1">🔴 Inactivo</span>

                    )}

                  </td>

                  <td className="py-4 px-4 text-right space-x-2">

                    <Button variant="secondary" onClick={() => openEditModal(u)} className="px-3 py-1 text-xs">

                      Editar

                    </Button>

                    <Button variant="secondary" onClick={() => setResetUser(u)} className="px-3 py-1 text-xs border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-900/20">

                      Clave

                    </Button>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      </div>


      {/* MODAL DE EDICIÓN DE USUARIO */}

      {editingUser && (

        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">

          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">

            <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Editar Usuario #{editingUser.id}</h3>

           

            <form onSubmit={handleUpdateUser} className="space-y-4">

              <Input label="Usuario" value={editFormData.username} onChange={(e) => setEditFormData({...editFormData, username: e.target.value})} required />

              <Input label="Correo" type="email" value={editFormData.email} onChange={(e) => setEditFormData({...editFormData, email: e.target.value})} required />

             

              <div className="flex flex-col gap-1">

                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">Rol</label>

                <select

                  value={editFormData.role}

                  onChange={(e) => setEditFormData({...editFormData, role: e.target.value})}

                  className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 dark:text-white"

                >

                  <option value="client">Cliente</option>

                  <option value="tech">Técnico</option>

                  <option value="admin">Administrador</option>

                </select>

              </div>


              <div className="flex items-center gap-2 mt-4">

                <input

                  type="checkbox"

                  id="isActive"

                  checked={editFormData.is_active}

                  onChange={(e) => setEditFormData({...editFormData, is_active: e.target.checked})}

                  className="w-4 h-4 text-indigo-600 bg-gray-100 border-gray-300 rounded focus:ring-indigo-500"

                />

                <label htmlFor="isActive" className="text-sm font-medium text-gray-700 dark:text-gray-300">

                  Usuario Activo (Permitir login)

                </label>

              </div>


              <div className="flex justify-end gap-3 pt-4">

                <Button type="button" variant="secondary" onClick={() => setEditingUser(null)}>Cancelar</Button>

                <Button type="submit" isLoading={isSaving}>Guardar Cambios</Button>

              </div>

            </form>

          </div>

        </div>

      )}


      {/* MODAL DE CAMBIO DE CONTRASEÑA */}

      {resetUser && (

        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">

          <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl">

            <h3 className="text-xl font-bold text-red-600 dark:text-red-400 mb-2">Resetear Contraseña</h3>

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Nueva clave para: <span className="font-bold">{resetUser.username}</span></p>

           

            <form onSubmit={handleResetPassword} className="space-y-4">

              <Input

                label="Nueva Contraseña"

                type="password"

                value={newPassword}

                onChange={(e) => setNewPassword(e.target.value)}

                required

              />

              <div className="flex justify-end gap-3 pt-2">

                <Button type="button" variant="secondary" onClick={() => {setResetUser(null); setNewPassword('');}}>Cancelar</Button>

                <Button type="submit" isLoading={isResetting} className="bg-red-600 hover:bg-red-700 border-none text-white">Confirmar</Button>

              </div>

            </form>

          </div>

        </div>

      )}


    </div>

  );

}