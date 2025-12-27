'use client';

import React, { useState, useRef, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, ArrowLeft, ArrowRight, Check, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { PRODUCT_IMPORT_SCHEMA } from '../../../../lib/products/product-import-schema';
import { autoMapHeaders, getMissingRequiredFields } from '../../../../lib/products/header-mapping';
import { generatePreview, prepareProductsForImport } from '../../../../lib/products/product-import-validation';
import { downloadTemplate } from '../../../../lib/products/product-import-templates';
import styles from './ProductImportModal.module.css';

/**
 * Modal de importación de productos con flujo wizard de 3 pasos
 * Paso 1: Subir archivo (CSV/Excel)
 * Paso 2: Mapeo de columnas con auto-detección
 * Paso 3: Preview y confirmación
 */
const ProductImportModal = ({
  isOpen,
  onClose,
  onImportComplete,
}) => {
  // Estado del wizard
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Estado del archivo
  const [file, setFile] = useState(null);
  const [headers, setHeaders] = useState([]);
  const [rows, setRows] = useState([]);
  const [startRow, setStartRow] = useState(1);
  
  // Estado del mapeo
  const [columnMapping, setColumnMapping] = useState({});
  const [autoMapResult, setAutoMapResult] = useState(null);
  
  // Estado del esquema dinámico
  const [dynamicSchema, setDynamicSchema] = useState({
    priceLists: [],
    branches: [],
    priceFields: [],
    stockFields: [],
  });
  const [schemaLoading, setSchemaLoading] = useState(false);
  
  // Estado de configuración de importación
  const [importMode, setImportMode] = useState('upsert'); // 'create-only' | 'update-only' | 'upsert'
  const [autoCreateFeatures, setAutoCreateFeatures] = useState(true);
  
  // Estado del preview
  const [previewData, setPreviewData] = useState([]);
  const [validationSummary, setValidationSummary] = useState(null);
  
  // Estado de la importación
  const [importResult, setImportResult] = useState(null);
  
  const fileInputRef = useRef(null);
  
  // Cargar esquema dinámico al montar
  React.useEffect(() => {
    if (isOpen) {
      loadDynamicSchema();
    }
  }, [isOpen]);
  
  // Cargar esquema dinámico desde el servidor
  const loadDynamicSchema = useCallback(async () => {
    setSchemaLoading(true);
    try {
      const response = await fetch('/api/products/import/schema');
      if (response.ok) {
        const data = await response.json();
        setDynamicSchema(data);
      } else {
        console.error('Error al cargar esquema dinámico');
      }
    } catch (error) {
      console.error('Error al cargar esquema dinámico:', error);
    } finally {
      setSchemaLoading(false);
    }
  }, []);
  
  // Resetear estado al cerrar
  const handleClose = useCallback(() => {
    setStep(1);
    setFile(null);
    setHeaders([]);
    setRows([]);
    setStartRow(1);
    setColumnMapping({});
    setAutoMapResult(null);
    setPreviewData([]);
    setValidationSummary(null);
    setImportResult(null);
    setError(null);
    setLoading(false);
    setImportMode('upsert');
    setAutoCreateFeatures(true);
    onClose();
  }, [onClose]);
  
  // Función para corregir caracteres con problemas de codificación
  const fixEncoding = (text) => {
    if (typeof text !== 'string') return text;
    let fixed = text;
    fixed = fixed.replace(/Ã¡/g, 'á').replace(/Ã©/g, 'é').replace(/Ã­/g, 'í');
    fixed = fixed.replace(/Ã³/g, 'ó').replace(/Ãº/g, 'ú').replace(/Ã±/g, 'ñ');
    fixed = fixed.replace(/Ã'/g, 'Ñ').replace(/Ã¼/g, 'ü');
    return fixed;
  };
  
  // Procesar archivo subido
  const processFile = useCallback((uploadedFile, headerRow = 1) => {
    const reader = new FileReader();
    
    reader.onload = (event) => {
      try {
        const workbook = XLSX.read(event.target.result, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // Obtener rango de la hoja
        const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
        const maxCol = range.e.c;
        const maxRow = range.e.r;
        
        // Convertir a array 2D
        const data = [];
        for (let row = 0; row <= maxRow; row++) {
          const rowData = [];
          for (let col = 0; col <= maxCol; col++) {
            const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
            const cell = worksheet[cellAddress];
            let value = cell ? cell.v : undefined;
            if (typeof value === 'string') {
              value = fixEncoding(value);
            }
            rowData[col] = value;
          }
          data.push(rowData);
        }
        
        if (data.length === 0) {
          setError('El archivo está vacío');
          return;
        }
        
        // Extraer headers y filas de datos
        const headerRowIndex = headerRow - 1;
        const headerData = data[headerRowIndex] || [];
        const extractedHeaders = headerData.map((h, i) => {
          const headerValue = h?.toString()?.trim();
          // Si el header está vacío o es undefined, usar un nombre genérico
          return headerValue || `Columna ${String.fromCharCode(65 + i)}`;
        });
        
        // Usar headerRowIndex (0-indexed) en lugar de headerRow (1-indexed)
        // para tomar las filas inmediatamente después de los headers
        const dataRows = data.slice(headerRowIndex + 1).filter(row => 
          row.some(cell => cell !== null && cell !== undefined && cell !== '')
        );
        
        setHeaders(extractedHeaders);
        setRows(dataRows);
        
        // Verificar que el esquema dinámico esté cargado
        if (!dynamicSchema.priceFields || !dynamicSchema.stockFields) {
          // Si el esquema no está cargado, intentar cargarlo ahora
          loadDynamicSchema().then(() => {
            // Reprocesar el archivo una vez cargado el esquema
            if (file) {
              processFile(file, headerRow);
            }
          });
          return;
        }
        
        // Preparar campos dinámicos para el auto-mapeo
        const dynamicFields = [
          ...dynamicSchema.priceFields.map(pf => {
            const labelLower = pf.label.toLowerCase().trim();
            const priceListNameLower = pf.priceListName.toLowerCase().trim();
            return {
              key: pf.key,
              label: pf.label,
              synonyms: [
                // Incluir el label completo exacto (mayor prioridad) - múltiples formatos
                labelLower,
                labelLower.replace(/\s+/g, ' '), // Normalizar espacios múltiples
                labelLower.replace(/\s+/g, ''), // Sin espacios
                // Variaciones con el nombre de la lista de precios
                `precio - ${priceListNameLower}`,
                `precio-${priceListNameLower}`,
                `precio ${priceListNameLower}`,
                priceListNameLower, 
                // Variaciones sin espacios
                priceListNameLower.replace(/\s+/g, ''),
                `precio${priceListNameLower.replace(/\s+/g, '')}`,
                // Sinónimos genéricos (menor prioridad)
                'precio', 
                'price',
              ]
            };
          }),
          ...dynamicSchema.stockFields.map(sf => {
            const labelLower = sf.label.toLowerCase().trim();
            const branchNameLower = sf.branchName.toLowerCase().trim();
            const branchCodeLower = (sf.branchCode || '').toLowerCase().trim();
            return {
              key: sf.key,
              label: sf.label,
              synonyms: [
                // Incluir el label completo exacto (mayor prioridad) - múltiples formatos
                labelLower,
                labelLower.replace(/\s+/g, ' '), // Normalizar espacios múltiples
                labelLower.replace(/\s+/g, ''), // Sin espacios
                // Variaciones con el nombre de la sucursal
                `stock - ${branchNameLower}`,
                `stock-${branchNameLower}`,
                `stock ${branchNameLower}`, 
                branchNameLower,
                // Variaciones con código de sucursal (si existe)
                ...(branchCodeLower ? [
                  `stock ${branchCodeLower}`,
                  `stock-${branchCodeLower}`,
                  `stock - ${branchCodeLower}`,
                ] : []),
                // Variaciones sin espacios
                branchNameLower.replace(/\s+/g, ''),
                `inventario ${branchNameLower}`,
                `existencia ${branchNameLower}`,
                // Sinónimos genéricos (menor prioridad)
                'stock', 
                'inventario', 
                'existencia',
              ]
            };
          })
        ];
        
        // Ejecutar auto-mapeo con umbral más bajo para mejor detección (especialmente para stocks)
        const mapResult = autoMapHeaders(extractedHeaders, 0.4, dynamicFields); // Umbral más bajo para detectar más matches, especialmente stocks
        setAutoMapResult(mapResult);
        
        // Convertir el mapeo de índice a número para asegurar consistencia
        const normalizedMapping = {};
        for (const [colIndexStr, fieldKey] of Object.entries(mapResult.mapping)) {
          normalizedMapping[parseInt(colIndexStr)] = fieldKey;
        }
        setColumnMapping(normalizedMapping);
        
        
        setError(null);
        setStep(2);
      } catch (err) {
        console.error('Error procesando archivo:', err);
        setError('Error al procesar el archivo. Asegúrate de que sea un archivo Excel o CSV válido.');
      }
    };
    
    reader.onerror = () => {
      setError('Error al leer el archivo');
    };
    
    reader.readAsBinaryString(uploadedFile);
  }, [dynamicSchema, loadDynamicSchema]);
  
  // Handler para selección de archivo
  const handleFileSelect = (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;
    
    setFile(uploadedFile);
    processFile(uploadedFile, startRow);
  };
  
  // Handler para cambio de fila de inicio
  const handleStartRowChange = (newStartRow) => {
    setStartRow(newStartRow);
    if (file) {
      processFile(file, newStartRow);
    }
  };
  
  // Handler para cambio de mapeo de columna
  const handleMappingChange = (columnIndex, fieldKey) => {
    setColumnMapping(prev => {
      const newMapping = { ...prev };
      
      // Si se está deseleccionando
      if (!fieldKey) {
        delete newMapping[columnIndex];
        return newMapping;
      }
      
      // Remover el campo de cualquier otra columna
      for (const key of Object.keys(newMapping)) {
        if (newMapping[key] === fieldKey && parseInt(key) !== columnIndex) {
          delete newMapping[key];
        }
      }
      
      newMapping[columnIndex] = fieldKey;
      return newMapping;
    });
    
    setError(null);
  };
  
  // Validar mapeo y pasar al preview
  const handleProceedToPreview = () => {
    const missingFields = getMissingRequiredFields(columnMapping);
    const mappedFieldKeys = new Set(Object.values(columnMapping));
    
    // Verificar campos dinámicos requeridos
    const requiredPriceFields = dynamicSchema.priceFields.filter(pf => pf.required);
    const hasRequiredPrice = requiredPriceFields.some(pf => mappedFieldKeys.has(pf.key));
    const hasBasicPrice = mappedFieldKeys.has('price');
    
    // Se requiere al menos un precio dinámico requerido
    const priceValid = (requiredPriceFields.length > 0 && hasRequiredPrice) || requiredPriceFields.length === 0;
    
    if (missingFields.length > 0 || !priceValid) {
      const missingLabels = missingFields.map(key => {
        const field = PRODUCT_IMPORT_SCHEMA.find(f => f.key === key);
        return field?.label || key;
      });
      
      if (!priceValid && requiredPriceFields.length > 0) {
        const missingPriceField = requiredPriceFields[0];
        missingLabels.push(missingPriceField.label);
      }
      
      setError(`Faltan campos requeridos: ${missingLabels.join(', ')}`);
      return;
    }
    
    // Generar preview (la función generatePreview ya maneja campos dinámicos internamente)
    const preview = generatePreview(rows, columnMapping, 10);
    setPreviewData(preview);
    
    // Validar todas las filas para el resumen
    const dynamicSchemaForValidation = {
      priceFields: dynamicSchema.priceFields.map(pf => ({
        key: pf.key,
        priceListId: pf.priceListId,
        required: pf.required
      })),
      stockFields: dynamicSchema.stockFields.map(sf => ({
        key: sf.key,
        branchId: sf.branchId
      }))
    };
    
    const { products, errors } = prepareProductsForImport(rows, columnMapping, dynamicSchemaForValidation);
    setValidationSummary({
      totalRows: rows.length,
      validRows: products.length,
      invalidRows: errors.length,
      errors: errors.slice(0, 10), // Mostrar solo los primeros 10 errores
    });
    
    setError(null);
    setStep(3);
  };
  
  // Ejecutar importación
  const handleImport = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const dynamicSchemaForValidation = {
        priceFields: dynamicSchema.priceFields.map(pf => ({
          key: pf.key,
          priceListId: pf.priceListId,
          required: pf.required
        })),
        stockFields: dynamicSchema.stockFields.map(sf => ({
          key: sf.key,
          branchId: sf.branchId
        }))
      };
      
      const { products, errors } = prepareProductsForImport(rows, columnMapping, dynamicSchemaForValidation);
      
      if (products.length === 0) {
        setError('No hay productos válidos para importar');
        setLoading(false);
        return;
      }
      
      const response = await fetch('/api/products/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          products,
          mapping: columnMapping,
          importMode,
          autoCreateFeatures,
        }),
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        setError(result.error || 'Error al importar productos');
        setLoading(false);
        return;
      }
      
      setImportResult(result);
      setStep(4); // Paso de resultados
      
      // Notificar al padre
      if (onImportComplete) {
        onImportComplete(result);
      }
      
      // Disparar evento para actualizar la lista
      window.dispatchEvent(new CustomEvent('productsUpdated'));
      window.dispatchEvent(new CustomEvent('planUsageUpdate'));
      
    } catch (err) {
      console.error('Error en importación:', err);
      setError('Error de conexión al importar productos');
    } finally {
      setLoading(false);
    }
  };
  
  // Obtener campos ya mapeados
  const getMappedFields = () => new Set(Object.values(columnMapping));
  
  // Renderizar botones del footer según el paso
  const renderFooterActions = () => {
    if (step === 1) {
      // Paso 1 no tiene botones de navegación
      return null;
    }
    
    if (step === 2) {
      return (
        <>
          <button 
            onClick={() => setStep(1)} 
            className={styles.btnSecondary}
          >
            <ArrowLeft size={16} />
            Volver
          </button>
          <button 
            onClick={handleProceedToPreview} 
            className={styles.btnPrimary}
          >
            Continuar al Preview
            <ArrowRight size={16} />
          </button>
        </>
      );
    }
    
    if (step === 3) {
      return (
        <>
          <button 
            onClick={() => setStep(2)} 
            className={styles.btnSecondary}
          >
            <ArrowLeft size={16} />
            Ajustar Mapeo
          </button>
          <button 
            onClick={handleImport} 
            className={styles.btnPrimary}
            disabled={loading || validationSummary?.validRows === 0}
          >
            {loading ? (
              <>Importando...</>
            ) : (
              <>
                <Upload size={16} />
                Importar {validationSummary?.validRows || 0} Productos
              </>
            )}
          </button>
        </>
      );
    }
    
    if (step === 4) {
      return (
        <button onClick={handleClose} className={styles.btnPrimary}>
          Cerrar
        </button>
      );
    }
    
    return null;
  };
  
  // Renderizar paso 1: Subir archivo
  const renderUploadStep = () => (
    <div className={styles.stepContent}>
      {/* Sección de carga de archivo */}
      <div className={styles.uploadAreaContainer}>
        <div className={styles.uploadArea}>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept=".xlsx,.xls,.csv"
            className={styles.fileInput}
            id="productFileInput"
          />
          <label htmlFor="productFileInput" className={styles.uploadLabel}>
            <div className={styles.uploadIcon}>
              <Upload size={56} strokeWidth={1.5} />
            </div>
            <div className={styles.uploadText}>
              <p className={styles.uploadTitle}>Haz clic para seleccionar un archivo</p>
              <p className={styles.uploadSubtitle}>o arrastra y suelta aquí</p>
              <p className={styles.uploadFormats}>Formatos soportados: Excel (.xlsx, .xls) y CSV</p>
            </div>
          </label>
        </div>
        
        {file && (
          <div className={styles.fileInfo}>
            <FileSpreadsheet size={20} />
            <span className={styles.fileName}>{file.name}</span>
            <span className={styles.fileSize}>({(file.size / 1024).toFixed(2)} KB)</span>
          </div>
        )}
      </div>

      {/* Sección de descarga de plantillas con instrucciones integradas */}
      <div className={styles.templatesSection}>
        <h3 className={styles.templatesTitle}>
          <FileSpreadsheet size={20} />
          Descargar Plantillas
        </h3>
        <p className={styles.templatesDescription}>
          Descarga una plantilla de ejemplo para ver el formato requerido y guiarte al crear tu archivo.
        </p>
        <div className={styles.templatesButtons}>
          <button
            onClick={async () => {
              try {
                await downloadTemplate('basic');
              } catch (error) {
                setError('Error al generar la plantilla. Por favor, inténtalo de nuevo.');
              }
            }}
            className={styles.templateButton}
            type="button"
          >
            <div className={styles.templateButtonIcon}>
              <FileSpreadsheet size={24} />
            </div>
            <div className={styles.templateButtonContent}>
              <span className={styles.templateButtonTitle}>Plantilla Básica</span>
              <span className={styles.templateButtonDescription}>
                Campos esenciales: SKU, Nombre, Costo, Precio
              </span>
            </div>
          </button>
          <button
            onClick={async () => {
              try {
                await downloadTemplate('complete');
              } catch (error) {
                setError('Error al generar la plantilla. Por favor, inténtalo de nuevo.');
              }
            }}
            className={styles.templateButton}
            type="button"
          >
            <div className={styles.templateButtonIcon}>
              <FileSpreadsheet size={24} />
            </div>
            <div className={styles.templateButtonContent}>
              <span className={styles.templateButtonTitle}>Plantilla Completa</span>
              <span className={styles.templateButtonDescription}>
                Todos los campos incluyendo características (marca, modelo, categoría, etc.)
              </span>
            </div>
          </button>
        </div>
        
        {/* Instrucciones integradas */}
        <div className={styles.templatesInstructions}>
          <h4>Instrucciones:</h4>
          <ul>
            <li>El archivo debe contener una fila de encabezados con los nombres de las columnas</li>
            <li>Campos requeridos: SKU, Nombre, Costo, Precio de Venta</li>
            <li>Campos opcionales: Descripción, Código de Barras, Activo, Aplica IVA, Peso</li>
            <li>Puedes añadir imágenes usando el campo "Imágenes" con URLs directas separadas por comas (ej: https://ejemplo.com/img1.jpg,https://ejemplo.com/img2.jpg). Máximo 8 imágenes por producto.</li>
            <li>Para características (marca, modelo, categoría, etc.), descarga la plantilla completa</li>
          </ul>
        </div>
      </div>

      {/* Sección de configuración de importación */}
      <div className={styles.importConfigSection}>
        <h3 className={styles.importConfigTitle}>Configuración de Importación</h3>
        
        <div className={styles.importConfigField}>
          <label className={styles.importConfigLabel}>
            Modo de Importación:
          </label>
          <select
            value={importMode}
            onChange={(e) => setImportMode(e.target.value)}
            className={styles.importConfigSelect}
          >
            <option value="create-only">Solo crear nuevos productos</option>
            <option value="update-only">Solo actualizar productos existentes</option>
            <option value="upsert">Crear y actualizar (recomendado)</option>
          </select>
          <p className={styles.importConfigHelp}>
            {importMode === 'create-only' && 'Solo se crearán productos nuevos. Los SKUs existentes se omitirán.'}
            {importMode === 'update-only' && 'Solo se actualizarán productos existentes. Los SKUs nuevos se omitirán.'}
            {importMode === 'upsert' && 'Se crearán productos nuevos y se actualizarán los existentes según corresponda.'}
          </p>
        </div>

        <div className={styles.importConfigField}>
          <label className={styles.importConfigCheckboxLabel}>
            <input
              type="checkbox"
              checked={autoCreateFeatures}
              onChange={(e) => setAutoCreateFeatures(e.target.checked)}
              className={styles.importConfigCheckbox}
            />
            <span>Crear características automáticamente</span>
          </label>
          <p className={styles.importConfigHelp}>
            Si está habilitado, se crearán automáticamente categorías, marcas, modelos, años, colores y tallas que no existan en el sistema.
          </p>
        </div>
      </div>
    </div>
  );
  
  // Renderizar paso 2: Mapeo de columnas
  const renderMappingStep = () => {
    const mappedFields = getMappedFields();
    
    return (
      <div className={styles.stepContent}>
        {/* Sección combinada: Fila de encabezados y Campos requeridos */}
        <div className={styles.mappingControlsSection}>
          <div className={styles.startRowControl}>
            <label className={styles.startRowLabel}>
              Fila de encabezados:
            </label>
            <div className={styles.startRowInputGroup}>
              <input
                type="number"
                min="1"
                max="10"
                value={startRow}
                onChange={(e) => handleStartRowChange(parseInt(e.target.value) || 1)}
                className={styles.startRowInput}
              />
              <span className={styles.startRowHelp}>
                (1 = primera fila)
              </span>
            </div>
            <p className={styles.startRowDescription}>
              Indica en qué fila del archivo están los nombres de las columnas. Si tu archivo tiene filas de título o información antes de los encabezados, ajusta este número.
            </p>
          </div>
          
          <div className={styles.requiredFieldsControl}>
            <h4 className={styles.requiredFieldsTitle}>Campos requeridos:</h4>
            <div className={styles.requiredFieldsList}>
              {PRODUCT_IMPORT_SCHEMA.filter(f => f.required).map(field => {
                const isMapped = mappedFields.has(field.key);
                return (
                  <span 
                    key={field.key} 
                    className={`${styles.requiredFieldTag} ${isMapped ? styles.mapped : styles.notMapped}`}
                  >
                    {isMapped ? <Check size={12} /> : <X size={12} />}
                    {field.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
        
        <div className={styles.mappingInfo}>
          <p>
            Se detectaron <strong>{headers.length}</strong> columnas y <strong>{rows.length}</strong> filas de datos.
            {autoMapResult && (
              <>
                {' '}Se mapearon automáticamente <strong>{Object.keys(columnMapping).length}</strong> de {headers.length} columnas.
                {autoMapResult.unmappedHeaders.length > 0 && (
                  <span className={styles.unmappedWarning}>
                    {' '}({autoMapResult.unmappedHeaders.length} columnas requieren mapeo manual)
                  </span>
                )}
              </>
            )}
          </p>
          <p className={styles.mappingHelp}>
            Los campos se han mapeado automáticamente. Por favor, verifica que cada columna corresponda al campo correcto.
            Puedes ajustar cualquier mapeo si es necesario.
          </p>
        </div>
        
        <div className={styles.mappingTable}>
          <div className={styles.mappingTableHeader}>
            <div className={styles.mappingTableHeaderCell}>Columna del Archivo</div>
            <div className={styles.mappingTableHeaderCell}>Campo del Sistema</div>
          </div>
          
          <div className={styles.mappingTableBody}>
            {headers.map((header, index) => {
              const selectedField = columnMapping[index];
              const columnLetter = String.fromCharCode(65 + index);
              
              // Verificar si este mapeo fue automático
              const autoMapped = autoMapResult?.headerResults?.find(
                hr => hr.columnIndex === index && hr.suggestedField === selectedField
              );
              const isAutoMapped = autoMapped && autoMapped.confidence >= 0.5;
              
              // Obtener información del header para mostrar
              const headerDisplay = header && header !== `Columna ${columnLetter}` 
                ? header 
                : `Columna ${columnLetter} (sin nombre)`;
              
              return (
                <div key={index} className={styles.mappingTableRow}>
                  <div className={styles.mappingTableFieldCell}>
                    <span className={styles.columnHeader}>{headerDisplay}</span>
                    {isAutoMapped && (
                      <span className={styles.autoMappedBadge} title={`Mapeo automático (confianza: ${Math.round(autoMapped.confidence * 100)}%)`}>
                        <Check size={12} />
                        Auto
                      </span>
                    )}
                  </div>
                  
                  <div className={styles.mappingTableColumnCell}>
                    <select
                      value={selectedField || ''}
                      onChange={(e) => handleMappingChange(index, e.target.value || null)}
                      className={`${styles.fieldSelect} ${selectedField ? styles.fieldSelected : ''} ${isAutoMapped ? styles.autoMapped : ''}`}
                    >
                      <option value="">-- Sin asignar --</option>
                      
                      {/* Campos básicos */}
                      <optgroup label="Campos Básicos">
                        {PRODUCT_IMPORT_SCHEMA.filter(f => 
                          !['ivaRate', 'iepsRate', 'category', 'brand', 'model', 'year', 'color', 'size', 'includeOnline'].includes(f.key)
                        ).map(field => {
                          const isUsed = mappedFields.has(field.key) && selectedField !== field.key;
                          return (
                            <option 
                              key={field.key} 
                              value={field.key}
                              disabled={isUsed}
                            >
                              {field.label} {field.required ? '*' : ''} {isUsed ? '(ya asignado)' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                      
                      {/* Impuestos */}
                      <optgroup label="Impuestos">
                        {PRODUCT_IMPORT_SCHEMA.filter(f => 
                          ['ivaRate', 'iepsRate'].includes(f.key)
                        ).map(field => {
                          const isUsed = mappedFields.has(field.key) && selectedField !== field.key;
                          return (
                            <option 
                              key={field.key} 
                              value={field.key}
                              disabled={isUsed}
                            >
                              {field.label} {isUsed ? '(ya asignado)' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                      
                      {/* Características */}
                      <optgroup label="Características">
                        {PRODUCT_IMPORT_SCHEMA.filter(f => 
                          ['category', 'brand', 'model', 'year', 'color', 'size', 'includeOnline'].includes(f.key)
                        ).map(field => {
                          const isUsed = mappedFields.has(field.key) && selectedField !== field.key;
                          return (
                            <option 
                              key={field.key} 
                              value={field.key}
                              disabled={isUsed}
                            >
                              {field.label} {isUsed ? '(ya asignado)' : ''}
                            </option>
                          );
                        })}
                      </optgroup>
                      
                      {/* Campos dinámicos de precios */}
                      {dynamicSchema.priceFields.length > 0 && (
                        <optgroup label="Precios por Lista">
                          {dynamicSchema.priceFields.map(field => {
                            const isUsed = mappedFields.has(field.key) && selectedField !== field.key;
                            return (
                              <option 
                                key={field.key} 
                                value={field.key}
                                disabled={isUsed}
                              >
                                {field.label} {field.required ? '*' : ''} {isUsed ? '(ya asignado)' : ''}
                              </option>
                            );
                          })}
                        </optgroup>
                      )}
                      
                      {/* Campos dinámicos de stock */}
                      {dynamicSchema.stockFields.length > 0 && (
                        <optgroup label="Stock por Sucursal">
                          {dynamicSchema.stockFields.map(field => {
                            const isUsed = mappedFields.has(field.key) && selectedField !== field.key;
                            return (
                              <option 
                                key={field.key} 
                                value={field.key}
                                disabled={isUsed}
                              >
                                {field.label} {isUsed ? '(ya asignado)' : ''}
                              </option>
                            );
                          })}
                        </optgroup>
                      )}
                    </select>
                    
                    {selectedField && (
                      <div className={`${styles.selectedFieldBadge} ${isAutoMapped ? styles.autoMappedBadge : ''}`}>
                        <Check size={14} />
                        <span>
                          {PRODUCT_IMPORT_SCHEMA.find(f => f.key === selectedField)?.label ||
                           dynamicSchema.priceFields.find(f => f.key === selectedField)?.label ||
                           dynamicSchema.stockFields.find(f => f.key === selectedField)?.label ||
                           selectedField}
                        </span>
                        {isAutoMapped && (
                          <span className={styles.confidenceBadge}>
                            {Math.round(autoMapped.confidence * 100)}%
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleMappingChange(index, null);
                          }}
                          className={styles.clearFieldButton}
                          type="button"
                          title="Deseleccionar campo"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };
  
  // Renderizar paso 3: Preview
  const renderPreviewStep = () => (
    <div className={styles.stepContent}>
      <div className={styles.previewHeader}>
        <div className={styles.previewSummary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Total de filas:</span>
            <span className={styles.summaryValue}>{validationSummary?.totalRows || 0}</span>
          </div>
          <div className={`${styles.summaryItem} ${styles.summarySuccess}`}>
            <CheckCircle2 size={16} />
            <span className={styles.summaryLabel}>Válidas:</span>
            <span className={styles.summaryValue}>{validationSummary?.validRows || 0}</span>
          </div>
          {validationSummary?.invalidRows > 0 && (
            <div className={`${styles.summaryItem} ${styles.summaryError}`}>
              <AlertTriangle size={16} />
              <span className={styles.summaryLabel}>Con errores:</span>
              <span className={styles.summaryValue}>{validationSummary?.invalidRows || 0}</span>
            </div>
          )}
        </div>
      </div>
      
      {validationSummary?.errors.length > 0 && (
        <div className={styles.validationErrors}>
          <h4>Errores encontrados (primeros {validationSummary.errors.length}):</h4>
          <ul>
            {validationSummary.errors.map((err, i) => (
              <li key={i}>
                <strong>Fila {err.rowIndex + 2}:</strong> {err.errors.join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}
      
      <div className={styles.previewTable}>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Estado</th>
              {PRODUCT_IMPORT_SCHEMA.filter(f => 
                Object.values(columnMapping).includes(f.key)
              ).map(field => (
                <th key={field.key}>{field.label}</th>
              ))}
              {dynamicSchema.priceFields.filter(f => 
                Object.values(columnMapping).includes(f.key)
              ).map(field => (
                <th key={field.key}>{field.label}</th>
              ))}
              {dynamicSchema.stockFields.filter(f => 
                Object.values(columnMapping).includes(f.key)
              ).map(field => (
                <th key={field.key}>{field.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {previewData.map((row, idx) => (
              <tr key={idx} className={row.isValid ? '' : styles.invalidRow}>
                <td>{idx + 1}</td>
                <td>
                  {row.isValid ? (
                    <CheckCircle2 size={16} className={styles.validIcon} />
                  ) : (
                    <AlertTriangle size={16} className={styles.invalidIcon} />
                  )}
                </td>
                {PRODUCT_IMPORT_SCHEMA.filter(f => 
                  Object.values(columnMapping).includes(f.key)
                ).map(field => (
                  <td key={field.key}>
                    {row.data[field.key]?.toString() || '-'}
                  </td>
                ))}
                {dynamicSchema.priceFields.filter(f => 
                  Object.values(columnMapping).includes(f.key)
                ).map(field => {
                  const price = row.data.prices?.find((p) => p.priceListId === field.priceListId);
                  return (
                    <td key={field.key}>
                      {price ? `$${price.price.toFixed(2)}` : '-'}
                    </td>
                  );
                })}
                {dynamicSchema.stockFields.filter(f => 
                  Object.values(columnMapping).includes(f.key)
                ).map(field => {
                  const stock = row.data.stocks?.find((s) => s.branchId === field.branchId);
                  return (
                    <td key={field.key}>
                      {stock !== undefined ? stock.stock : '-'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      
      {rows.length > 10 && (
        <p className={styles.previewNote}>
          Mostrando las primeras 10 filas de {rows.length} totales
        </p>
      )}
    </div>
  );
  
  // Renderizar paso 4: Resultados
  const renderResultsStep = () => (
    <div className={styles.stepContent}>
      <div className={styles.resultsContainer}>
        <div className={styles.resultsIcon}>
          {importResult?.successful > 0 ? (
            <CheckCircle2 size={48} className={styles.successIcon} />
          ) : (
            <AlertTriangle size={48} className={styles.warningIcon} />
          )}
        </div>
        
        <h2 className={styles.resultsTitle}>
          {importResult?.successful > 0 ? 'Importación Completada' : 'Importación con Errores'}
        </h2>
        
        <div className={styles.resultsStats}>
          <div className={styles.resultStat}>
            <span className={styles.resultStatValue}>{importResult?.total || 0}</span>
            <span className={styles.resultStatLabel}>Total procesados</span>
          </div>
          {importResult?.createdProducts?.length > 0 && (
            <div className={`${styles.resultStat} ${styles.resultSuccess}`}>
              <span className={styles.resultStatValue}>{importResult.createdProducts.length}</span>
              <span className={styles.resultStatLabel}>Creados</span>
            </div>
          )}
          {importResult?.updatedProducts?.length > 0 && (
            <div className={`${styles.resultStat} ${styles.resultInfo}`}>
              <span className={styles.resultStatValue}>{importResult.updatedProducts.length}</span>
              <span className={styles.resultStatLabel}>Actualizados</span>
            </div>
          )}
          <div className={`${styles.resultStat} ${styles.resultSuccess}`}>
            <span className={styles.resultStatValue}>{importResult?.successful || 0}</span>
            <span className={styles.resultStatLabel}>Exitosos</span>
          </div>
          {importResult?.failed > 0 && (
            <div className={`${styles.resultStat} ${styles.resultError}`}>
              <span className={styles.resultStatValue}>{importResult?.failed || 0}</span>
              <span className={styles.resultStatLabel}>Fallidos</span>
            </div>
          )}
        </div>

        {importResult?.createdFeatures && (
          <div className={styles.createdFeaturesSection}>
            <h4>Características Creadas:</h4>
            <div className={styles.createdFeaturesList}>
              {importResult.createdFeatures.categories > 0 && (
                <span className={styles.createdFeatureTag}>
                  {importResult.createdFeatures.categories} Categoría(s)
                </span>
              )}
              {importResult.createdFeatures.brands > 0 && (
                <span className={styles.createdFeatureTag}>
                  {importResult.createdFeatures.brands} Marca(s)
                </span>
              )}
              {importResult.createdFeatures.models > 0 && (
                <span className={styles.createdFeatureTag}>
                  {importResult.createdFeatures.models} Modelo(s)
                </span>
              )}
              {importResult.createdFeatures.years > 0 && (
                <span className={styles.createdFeatureTag}>
                  {importResult.createdFeatures.years} Año(s)
                </span>
              )}
              {importResult.createdFeatures.colors > 0 && (
                <span className={styles.createdFeatureTag}>
                  {importResult.createdFeatures.colors} Color(es)
                </span>
              )}
              {importResult.createdFeatures.sizes > 0 && (
                <span className={styles.createdFeatureTag}>
                  {importResult.createdFeatures.sizes} Talla(s)
                </span>
              )}
              {Object.values(importResult.createdFeatures).every(v => v === 0) && (
                <span className={styles.createdFeatureTag}>
                  Ninguna (todas ya existían)
                </span>
              )}
            </div>
          </div>
        )}
        
        {importResult?.errors?.length > 0 && (
          <div className={styles.resultErrors}>
            <h4>Errores:</h4>
            <ul>
              {importResult.errors.slice(0, 10).map((err, i) => (
                <li key={i}>
                  {err.sku ? `SKU "${err.sku}": ` : ''}{err.errors?.join(', ') || err.error}
                </li>
              ))}
              {importResult.errors.length > 10 && (
                <li>... y {importResult.errors.length - 10} errores más</li>
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
  
  if (!isOpen) return null;
  
  return (
    <div className={styles.modalOverlay} onClick={handleClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>Importar Productos</h2>
          <button className={styles.closeButton} onClick={handleClose}>
            <X size={24} />
          </button>
        </div>
        
        {/* Steps indicator */}
        {step < 4 && (
          <div className={styles.stepsIndicator}>
            <div className={`${styles.stepItem} ${step >= 1 ? styles.active : ''} ${step > 1 ? styles.completed : ''}`}>
              <div className={styles.stepNumber}>{step > 1 ? <Check size={16} /> : '1'}</div>
              <span className={styles.stepLabel}>Subir Archivo</span>
            </div>
            <div className={styles.stepLine}></div>
            <div className={`${styles.stepItem} ${step >= 2 ? styles.active : ''} ${step > 2 ? styles.completed : ''}`}>
              <div className={styles.stepNumber}>{step > 2 ? <Check size={16} /> : '2'}</div>
              <span className={styles.stepLabel}>Mapear Columnas</span>
            </div>
            <div className={styles.stepLine}></div>
            <div className={`${styles.stepItem} ${step >= 3 ? styles.active : ''}`}>
              <div className={styles.stepNumber}>3</div>
              <span className={styles.stepLabel}>Preview</span>
            </div>
          </div>
        )}
        
        {/* Error message */}
        {error && (
          <div className={styles.errorBanner}>
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}
        
        {/* Content */}
        <div className={styles.modalBody}>
          {step === 1 && renderUploadStep()}
          {step === 2 && renderMappingStep()}
          {step === 3 && renderPreviewStep()}
          {step === 4 && renderResultsStep()}
        </div>
        
        {/* Footer con botones de navegación */}
        {renderFooterActions() && (
          <div className={styles.modalFooter}>
            {renderFooterActions()}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductImportModal;

