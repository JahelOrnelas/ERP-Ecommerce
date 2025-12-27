'use client';

// Componente optimizado - wrapper para mantener compatibilidad
import TicketsConceptOptimized from './TicketsConceptOptimized';

// Wrapper que mantiene la misma interfaz para compatibilidad
const TicketsConcept = (props) => {
  return <TicketsConceptOptimized {...props} />;
};

export default TicketsConcept;
