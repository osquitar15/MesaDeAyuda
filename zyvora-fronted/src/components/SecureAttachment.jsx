import React, { useState, useEffect } from 'react';
import axios from 'axios';

// Componente Enterprise para renderizar archivos protegidos por JWT
const SecureAttachment = ({ fileUrl, filename, mimetype }) => {
  const [fileData, setFileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchSecureFile = async () => {
      try {
        // 1. Obtenemos el token
        const token = localStorage.getItem('token'); 

        // 🛡️ FIX: Leemos la URL base desde las variables de entorno de Vite
        const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

        // 2. Hacemos la petición a la URL del archivo (dinámica)
        const response = await axios.get(`${API_URL}${fileUrl}`, {
          headers: {
            Authorization: `Bearer ${token}`
          },
          responseType: 'blob' 
        });

        // 3. Convertimos la respuesta binaria
        const localUrl = URL.createObjectURL(response.data);
        setFileData(localUrl);
        setLoading(false);
      } catch (err) {
        console.error("Error descargando archivo seguro:", err);
        setError(true);
        setLoading(false);
      }
    };

    if (fileUrl) {
      fetchSecureFile();
    }
  }, [fileUrl]);

  if (loading) return <span className="text-sm text-gray-500 animate-pulse">Cargando archivo seguro...</span>;
  if (error) return <span className="text-sm text-red-500">Error al cargar archivo</span>;

  // 4. Lógica de renderizado según el tipo de archivo
  const isImage = mimetype && mimetype.startsWith('image/');

  if (isImage) {
    return (
      <img 
        src={fileData} 
        alt={filename} 
        className="max-w-xs rounded-lg border border-gray-200 shadow-sm"
      />
    );
  }

  // Documentos
  return (
    <a 
      href={fileData} 
      download={filename}
      className="inline-flex items-center px-3 py-2 text-sm font-medium text-blue-600 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
    >
      📎 Descargar {filename}
    </a>
  );
};

export default SecureAttachment;