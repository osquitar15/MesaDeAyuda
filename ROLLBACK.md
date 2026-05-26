# 🚨 Zyvora - Protocolo de Rollback de Emergencia

Este documento define la estrategia estandarizada para revertir despliegues defectuosos en el entorno de Producción.

## Nivel 1: Falla en el Frontend (React/Vercel)
**Síntomas:** Pantalla blanca, errores de UI, botones que no responden.
**Acción (Tiempo estimado < 1 min):**
1. Ingresar al dashboard de Vercel -> Proyecto Zyvora.
2. Navegar a la pestaña **Deployments**.
3. Identificar el último despliegue exitoso anterior al fallo.
4. Hacer clic en los 3 puntos (`...`) y seleccionar **Promote to Production** (o *Rollback*).
5. Vercel redirigirá el tráfico instantáneamente al build anterior.

## Nivel 2: Falla en el Backend (Flask/Render) sin cambios en BD
**Síntomas:** Errores 500 en endpoints, fallos de conexión por WebSockets, el endpoint `/api/health` marca `unhealthy`.
**Acción (Tiempo estimado < 2 min):**
1. Ingresar al dashboard de Render -> Web Service de Producción.
2. Navegar a la pestaña **Events**.
3. Ubicar el despliegue estable anterior (marcado en verde).
4. Hacer clic en **Rollback to this deploy**.
5. Render levantará la imagen del contenedor anterior y apagará la defectuosa.

## Nivel 3: Falla Crítica de Base de Datos (Neon PostgreSQL)
**Síntomas:** Migraciones corruptas, columnas eliminadas accidentalmente, datos perdidos durante un despliegue.
**Acción (Tiempo estimado < 5 min):**
⚠️ *Importante: Nunca hacer rollback del backend si la base de datos fue modificada, ya que el código viejo no entenderá la estructura nueva.*
1. Ingresar al dashboard de Neon.tech.
2. Ir a la rama principal (Producción) y seleccionar **Time Travel** / **Restore**.
3. Seleccionar el punto en el tiempo (minuto exacto) previo a la ejecución del despliegue defectuoso.
4. Una vez restaurada la base de datos, ejecutar el **Nivel 2** (Rollback del Backend) para alinear el código con la base de datos restaurada.