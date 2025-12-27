export const formatValue = (value, type, customComponent) => {
  if (customComponent) {
    return customComponent;
  }

  if (value == null) {
    return '-';
  }

  switch (type) {
    case 'date':
      return new Date(value).toLocaleDateString('es-ES');
      
    case 'datetime':
      return new Date(value).toLocaleString('es-ES');
      
    case 'currency':
      return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'EUR'
      }).format(value);
      
    case 'number':
      return new Intl.NumberFormat('es-ES').format(value);
      
    case 'percentage':
      return `${value}%`;
      
    case 'email':
      return value;
      
    case 'phone':
      return value;
      
    case 'url':
      return (
        <a href={value} target="_blank" rel="noopener noreferrer">
          {value}
        </a>
      );
      
    case 'boolean':
      return value ? 'Sí' : 'No';
      
    case 'text':
    default:
      return String(value);
  }
};

export const getColumnType = (column) => {
  return column.type || 'text';
};