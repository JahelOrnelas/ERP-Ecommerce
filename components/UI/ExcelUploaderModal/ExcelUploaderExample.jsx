import React, { useState } from 'react';
import ExcelUploaderModal from './ExcelUploaderModal';

/**
 * EJEMPLO DE USO: Carga de Clientes desde Excel
 * 
 * Este es un ejemplo completo de cómo implementar el ExcelUploaderModal
 * para importar clientes. Puedes adaptarlo para cualquier otro módulo.
 */
const ExcelUploaderExample = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [processedData, setProcessedData] = useState([]);

  // Definición de campos para CLIENTES
  const clientFieldDefinitions = [
    {
      key: 'nombre',
      label: 'Nombre',
      required: true,
      description: 'Nombre completo del cliente',
      transform: (value) => value?.toString().trim()
    },
    {
      key: 'correo',
      label: 'Correo Electrónico',
      required: true,
      description: 'Email del cliente',
      transform: (value) => value?.toString().toLowerCase().trim()
    },
    {
      key: 'telefono',
      label: 'Teléfono',
      required: false,
      description: 'Número de teléfono',
      transform: (value) => value?.toString().replace(/\D/g, '') // Solo números
    },
    {
      key: 'rfc',
      label: 'RFC',
      required: false,
      description: 'Registro Federal de Contribuyentes',
      transform: (value) => value?.toString().toUpperCase().trim()
    },
    {
      key: 'tipo',
      label: 'Tipo de Cliente',
      required: false,
      description: 'Individual o Empresa',
      transform: (value) => {
        const val = value?.toString().toLowerCase();
        return val === 'empresa' ? 'empresa' : 'individual';
      }
    },
    {
      key: 'direccion',
      label: 'Dirección',
      required: false,
      description: 'Domicilio del cliente'
    }
  ];

  // Callback cuando los datos han sido procesados
  const handleDataProcessed = (data) => {
    console.log('Datos procesados:', data);
    setProcessedData(data);
  };

  // Función para importar los clientes (conectar con tu mutation)
  const handleImportClientes = async () => {
    try {
      console.log('Importando clientes...', processedData);

      // Aquí llamarías a tu mutación de GraphQL
      // const { data } = await importClientesMutation({
      //   variables: { clientes: processedData }
      // });

      alert(`Se importaron ${processedData.length} clientes correctamente`);
      setIsModalOpen(false);
    } catch (error) {
      console.error('Error al importar:', error);
      alert('Error al importar clientes');
    }
  };

  // Botones de acción personalizados para el paso 3
  const actionButtons = (
    <>
      <button
        onClick={() => setIsModalOpen(false)}
        style={{
          padding: '12px 24px',
          borderRadius: '8px',
          background: 'var(--bg-secondary)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border-color)',
          cursor: 'pointer',
          fontWeight: 600
        }}
      >
        Cancelar
      </button>
      <button
        onClick={handleImportClientes}
        style={{
          padding: '12px 24px',
          borderRadius: '8px',
          background: 'var(--success-color)',
          color: 'white',
          border: 'none',
          cursor: 'pointer',
          fontWeight: 600
        }}
      >
        ✓ Importar {processedData.length} Clientes
      </button>
    </>
  );

  return (
    <div>
      <button onClick={() => setIsModalOpen(true)}>
        Abrir Modal de Excel
      </button>

      <ExcelUploaderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        fieldDefinitions={clientFieldDefinitions}
        onDataProcessed={handleDataProcessed}
        title="Importar Clientes desde Excel"
        actionButtons={actionButtons}
      />
    </div>
  );
};

export default ExcelUploaderExample;

/**
 * ============================================================
 * EJEMPLO DE USO PARA PRODUCTOS
 * ============================================================
 */

export const ProductosExcelExample = () => {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const productoFieldDefinitions = [
    {
      key: 'codigo',
      label: 'Código',
      required: true,
      description: 'Código único del producto'
    },
    {
      key: 'nombre',
      label: 'Nombre',
      required: true,
      description: 'Nombre del producto'
    },
    {
      key: 'precio_venta',
      label: 'Precio de Venta',
      required: true,
      description: 'Precio de venta al público',
      transform: (value) => parseFloat(value) || 0
    },
    {
      key: 'precio_compra',
      label: 'Precio de Compra',
      required: false,
      description: 'Costo del producto',
      transform: (value) => parseFloat(value) || 0
    },
    {
      key: 'stock',
      label: 'Stock Inicial',
      required: false,
      description: 'Cantidad inicial en inventario',
      transform: (value) => parseInt(value) || 0
    },
    {
      key: 'categoria',
      label: 'Categoría',
      required: false,
      description: 'Categoría del producto'
    },
    {
      key: 'claveUnidad',
      label: 'Unidad SAT',
      required: false,
      description: 'Clave de unidad SAT (ej: H87 para Pieza)',
      transform: (value) => value?.toString().trim() || null
    }
  ];

  return (
    <div>
      <button onClick={() => setIsModalOpen(true)}>
        Importar Productos desde Excel
      </button>

      <ExcelUploaderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        fieldDefinitions={productoFieldDefinitions}
        onDataProcessed={(data) => console.log('Productos:', data)}
        title="Importar Productos desde Excel"
      />
    </div>
  );
};

/**
 * ============================================================
 * ESTRUCTURA DE EXCEL RECOMENDADA PARA CLIENTES
 * ============================================================
 * 
 * | Nombre              | Correo                  | Teléfono   | RFC          | Tipo       | Dirección            |
 * |---------------------|-------------------------|------------|--------------|------------|----------------------|
 * | Juan Pérez          | juan@email.com          | 5551234567 | JUPX900101XX | individual | Calle 123           |
 * | Carnicería El Norte | carnorte@email.com      | 5559876543 | CEN850505XXX | empresa    | Av. Principal 456   |
 * | María González      | maria.g@email.com       | 5556667788 |              | individual | Col. Centro         |
 * 
 */

/**
 * ============================================================
 * ESTRUCTURA DE EXCEL RECOMENDADA PARA PRODUCTOS
 * ============================================================
 * 
 * | Código  | Nombre           | Precio Venta | Precio Compra | Stock | Categoría |
 * |---------|------------------|--------------|---------------|-------|-----------|
 * | PROD001 | Corte T-Bone     | 250.00       | 180.00        | 50    | Res       |
 * | PROD002 | Chuleta de Cerdo | 120.00       | 85.00         | 30    | Cerdo     |
 * | PROD003 | Pechuga de Pollo | 80.00        | 55.00         | 100   | Pollo     |
 * 
 */

