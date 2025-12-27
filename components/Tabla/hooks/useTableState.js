import { useState, useMemo } from 'react';
import { sortData } from '../utils/sorters';
import { filterData } from '../utils/filters';

const useTableState = (data, columns) => {
  const [selectedRows, setSelectedRows] = useState([]);
  const [sortConfig, setSortConfig] = useState({ field: null, direction: null });
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFields, setSearchFields] = useState([]);
  const [activeFilters, setActiveFilters] = useState({});

  // Datos filtrados y ordenados
  const filteredData = useMemo(() => {
    let result = [...data];

    // Aplicar búsqueda
    if (searchTerm && searchFields.length > 0) {
      result = result.filter(row => {
        return searchFields.some(field => {
          const column = columns.find(col => col.field === field);
          const value = column && typeof column.getValue === 'function' ? column.getValue(row) : row[field];
          if (value == null) return false;
          return String(value).toLowerCase().includes(searchTerm.toLowerCase());
        });
      });
    }

    // Aplicar filtros
    result = filterData(result, activeFilters, columns);

    // Aplicar ordenamiento
    if (sortConfig.field) {
      result = sortData(result, sortConfig.field, sortConfig.direction, columns);
    }

    return result;
  }, [data, searchTerm, searchFields, activeFilters, sortConfig, columns]);

  const handleSearch = (term, fields) => {
    setSearchTerm(term);
    setSearchFields(fields);
  };

  const handleSort = (field) => {
    setSortConfig(prev => ({
      field,
      direction: prev.field === field && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleFilter = (filterKey, filterValue) => {
    setActiveFilters(prev => ({
      ...prev,
      [filterKey]: filterValue
    }));
  };

  const handleRowSelection = (rowId, isSelected) => {
    setSelectedRows(prev => {
      if (isSelected) {
        return [...prev, rowId];
      } else {
        return prev.filter(id => id !== rowId);
      }
    });
  };

  const handleSelectAll = (isSelected) => {
    if (isSelected) {
      const allIds = filteredData.map((row, index) => row.id || index);
      setSelectedRows(allIds);
    } else {
      setSelectedRows([]);
    }
  };

  const clearFilters = () => {
    setActiveFilters({});
  };

  const clearSearch = () => {
    setSearchTerm('');
    setSearchFields([]);
  };

  return {
    filteredData,
    selectedRows,
    sortConfig,
    searchTerm,
    searchFields,
    activeFilters,
    handleSearch,
    handleSort,
    handleFilter,
    handleRowSelection,
    handleSelectAll,
    clearFilters,
    clearSearch
  };
};

export default useTableState;