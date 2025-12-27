// Exportar el componente optimizado como principal
export { default } from './TicketsConceptOptimized';

// También exportar el componente original para compatibilidad durante la transición
export { default as TicketsConceptOriginal } from './TicketsConcept';

// Exportar hooks para uso individual si se necesitan
export { default as useTicketsConceptRows } from './hooks/useTicketsConceptRows';
export { default as useTicketsConceptNavigation } from './hooks/useTicketsConceptNavigation';
export { default as useTicketsConceptProductSearch } from './hooks/useTicketsConceptProductSearch';
export { default as useTicketsConceptValidation } from './hooks/useTicketsConceptValidation';

// Exportar componentes
export { default as SearchModal } from './components/SearchModal';
export { default as TableRow } from './components/TableRow';

// Exportar utilidades
export * from './utils/ticketsConceptHelpers';
export * from './utils/ticketsConceptConstants';

// Exportar el componente optimizado con un nombre específico
export { default as TicketsConceptOptimized } from './TicketsConceptOptimized';