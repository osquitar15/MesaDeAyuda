export function StatusBadge({ status }) {
    // Diccionario de colores para los 9 estados avanzados
    const statusConfig = {
        'abierto': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
        'asignado': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400',
        'en_progreso': 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
        'en_espera_cliente': 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
        'en_espera_tercero': 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400',
        'escalado': 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
        'resuelto': 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
        'cerrado': 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
        'reabierto': 'bg-yellow-200 text-yellow-900 dark:bg-yellow-800/40 dark:text-yellow-500'
    };

    // Si llega un estado raro, le ponemos gris por defecto
    const style = statusConfig[status?.toLowerCase()] || 'bg-gray-100 text-gray-800';
    
    // Formateamos el texto: quitamos los guiones bajos y lo mostramos bonito
    const formattedStatus = status ? status.replace(/_/g, ' ') : 'Desconocido';
    
    return (
        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${style}`}>
            {formattedStatus}
        </span>
    );
}