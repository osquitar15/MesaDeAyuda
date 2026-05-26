import logging
from typing import Callable, Dict, List

logger = logging.getLogger(__name__)

class EventDispatcher:
    """
    Motor central de eventos. Patrón Publisher/Subscriber interno.
    Desacopla la lógica transaccional de los efectos secundarios (como notificaciones).
    """
    _listeners: Dict[str, List[Callable]] = {}

    @classmethod
    def register(cls, event_type: str, listener: Callable):
        """Registra una función para escuchar un tipo de evento específico."""
        if event_type not in cls._listeners:
            cls._listeners[event_type] = []
        if listener not in cls._listeners[event_type]:
            cls._listeners[event_type].append(listener)
            logger.debug(f"🎧 Listener {listener.__name__} registrado para {event_type}")

    @classmethod
    def emit(cls, event_type: str, **kwargs):
        """
        Dispara un evento. Atrapa las excepciones para que un fallo en un listener
        (ej. un error al enviar una notificación) NO haga rollback a la transacción
        principal (ej. la creación del ticket).
        """
        logger.info(f"📢 Despachando evento: {event_type}")
        
        if event_type in cls._listeners:
            for listener in cls._listeners[event_type]:
                try:
                    # Ejecutamos el listener pasándole todos los datos del evento
                    listener(**kwargs)
                except Exception as e:
                    # 🛡️ AISLAMIENTO DE FALLOS: Si la notificación falla, el ticket sigue guardado.
                    logger.error(f"❌ Error en listener {listener.__name__} para {event_type}: {str(e)}", exc_info=True)
        else:
            # 🛠️ CAMBIO A WARNING: Para que tu consola INFO lo muestre
            logger.warning(f"⚠️ Evento {event_type} emitido pero no hay listeners registrados.")