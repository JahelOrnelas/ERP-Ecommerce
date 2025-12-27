export const sortData = (data, field, direction, columns) => {
  const column = columns.find(col => col.field === field);
  return [...data].sort((a, b) => {
    let aVal = column && typeof column.getValue === 'function' ? column.getValue(a) : a[field];
    let bVal = column && typeof column.getValue === 'function' ? column.getValue(b) : b[field];

    // Manejar valores nulos
    if (aVal == null && bVal == null) return 0;
    if (aVal == null) return direction === 'asc' ? 1 : -1;
    if (bVal == null) return direction === 'asc' ? -1 : 1;

    // Determinar tipo de dato para ordenamiento apropiado
    if (typeof aVal === 'number' && typeof bVal === 'number') {
      return direction === 'asc' ? aVal - bVal : bVal - aVal;
    }

    // Para fechas
    if (isValidDate(aVal) && isValidDate(bVal)) {
      const dateA = new Date(aVal);
      const dateB = new Date(bVal);
      return direction === 'asc' ? dateA - dateB : dateB - dateA;
    }

    // Para strings
    aVal = String(aVal).toLowerCase();
    bVal = String(bVal).toLowerCase();

    if (direction === 'asc') {
      return aVal.localeCompare(bVal);
    } else {
      return bVal.localeCompare(aVal);
    }
  });
};

const isValidDate = (value) => {
  const date = new Date(value);
  return date instanceof Date && !isNaN(date);
};