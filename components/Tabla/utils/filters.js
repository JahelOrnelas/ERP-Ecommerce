export const filterData = (data, filters, columns) => {
  return data.filter(row => {
    return Object.entries(filters).every(([filterKey, filterValue]) => {
      if (!filterValue || (typeof filterValue === 'object' && Object.keys(filterValue).length === 0)) {
        return true;
      }

      const [field, filterType] = filterKey.split('_');
      const column = columns.find(col => col.field === field);
      const value = column && typeof column.getValue === 'function' ? column.getValue(row) : row[field];
      const columnType = column?.type || 'text';

      return applyFilter(value, filterValue, filterType, columnType);
    });
  });
};

const applyFilter = (value, filterValue, filterType, columnType) => {
  if (value == null) return false;

  switch (filterType) {
    case 'range':
      if (columnType === 'date' || columnType === 'datetime') {
        const date = new Date(value);
        const start = filterValue.start ? new Date(filterValue.start) : null;
        const end = filterValue.end ? new Date(filterValue.end) : null;

        if (start && end) {
          return date >= start && date <= end;
        } else if (start) {
          return date >= start;
        } else if (end) {
          return date <= end;
        }
        return true;
      }

      if (columnType === 'number' || columnType === 'currency') {
        const numValue = Number(value);
        const min = filterValue.min !== undefined ? Number(filterValue.min) : null;
        const max = filterValue.max !== undefined ? Number(filterValue.max) : null;

        if (min !== null && max !== null) {
          return numValue >= min && numValue <= max;
        } else if (min !== null) {
          return numValue >= min;
        } else if (max !== null) {
          return numValue <= max;
        }
        return true;
      }
      break;

    case 'equals':
      return String(value).toLowerCase() === String(filterValue).toLowerCase();

    case 'contains':
      return String(value).toLowerCase().includes(String(filterValue).toLowerCase());

    case 'startsWith':
      return String(value).toLowerCase().startsWith(String(filterValue).toLowerCase());

    case 'endsWith':
      return String(value).toLowerCase().endsWith(String(filterValue).toLowerCase());

    case 'boolean':
      return Boolean(value) === Boolean(filterValue);

    default:
      return true;
  }

  return true;
};