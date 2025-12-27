import React, { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import styles from './ExcelUploaderModal.module.css';

/**
 * Modal dinámico para carga y mapeo de archivos Excel
 * @param {boolean} isOpen - Estado de apertura del modal
 * @param {function} onClose - Función para cerrar el modal
 * @param {array} fieldDefinitions - Definición de campos requeridos
 * @param {function} onDataProcessed - Callback con los datos procesados
 * @param {string} title - Título del modal
 * @param {node} actionButtons - Botones de acción personalizados
 * @param {object} defaultColumnMapping - Mapeo por defecto de columnas (key: índice de columna)
 */
const ExcelUploaderModal = ({
  isOpen,
  onClose,
  fieldDefinitions = [],
  onDataProcessed,
  title = "Importar desde Excel",
  actionButtons,
  defaultColumnMapping = {}
}) => {
  const [step, setStep] = useState(1); // 1: Upload, 2: Mapping, 3: Preview
  const [file, setFile] = useState(null);
  const [excelData, setExcelData] = useState([]);
  const [excelColumns, setExcelColumns] = useState([]);
  const [columnMapping, setColumnMapping] = useState({});
  const [mappedData, setMappedData] = useState([]);
  const [errors, setErrors] = useState([]);
  const [startRow, setStartRow] = useState(1); // Fila desde la cual empezar a leer (1-indexed)
  const [correccionesAplicadas, setCorreccionesAplicadas] = useState(false);
  const fileInputRef = useRef(null);

  // Función para corregir caracteres con problemas de codificación
  const corregirCaracteres = (texto) => {
    if (typeof texto !== 'string') return texto;

    let textoCorregido = texto;

    // Correcciones para acentos minúsculas
    textoCorregido = textoCorregido.replace(/Ã¡/g, 'á');
    textoCorregido = textoCorregido.replace(/Ã©/g, 'é');
    textoCorregido = textoCorregido.replace(/Ã­/g, 'í');
    textoCorregido = textoCorregido.replace(/Ã³/g, 'ó');
    textoCorregido = textoCorregido.replace(/Ãº/g, 'ú');

    // Correcciones para acentos mayúsculas
    textoCorregido = textoCorregido.replace(/Ã/g, 'Á');
    textoCorregido = textoCorregido.replace(/Ã‰/g, 'É');
    textoCorregido = textoCorregido.replace(/Ã/g, 'Í');
    textoCorregido = textoCorregido.replace(/Ã"/g, 'Ó');
    textoCorregido = textoCorregido.replace(/Ãš/g, 'Ú');

    // Correcciones para ñ
    textoCorregido = textoCorregido.replace(/Ã±/g, 'ñ');
    textoCorregido = textoCorregido.replace(/Ã'/g, 'Ñ');

    // Correcciones para otros caracteres especiales
    textoCorregido = textoCorregido.replace(/Ã¼/g, 'ü');
    textoCorregido = textoCorregido.replace(/Ã¤/g, 'ä');
    textoCorregido = textoCorregido.replace(/Ã¶/g, 'ö');
    textoCorregido = textoCorregido.replace(/ÃŸ/g, 'ß');
    textoCorregido = textoCorregido.replace(/Ã§/g, 'ç');

    return textoCorregido;
  };

  // Función para detectar y corregir problemas de codificación en los datos
  const procesarDatosConCorreccion = (datos) => {
    return datos.map(fila =>
      fila.map(celda => {
        if (typeof celda === 'string') {
          return corregirCaracteres(celda);
        }
        return celda;
      })
    );
  };

  // Función para detectar si hay problemas de codificación
  const detectarProblemasCodificacion = (texto) => {
    if (typeof texto !== 'string') return false;

    // Patrones comunes de caracteres mal codificados
    const patronesProblema = [
      /Ã¡|Ã©|Ã­|Ã³|Ãº/,  // Acentos mal codificados
      /Ã±|Ã'/,          // Ñ mal codificada
      /Ã¼|Ã¤|Ã¶/,       // Umlauts mal codificados
      /Ã§|Ã¢|Ãª|Ã®|Ã´|Ã»/, // Otros caracteres especiales
      /Ã€|Ãˆ|ÃŒ|Ã'|Ã™/, // Mayúsculas con acentos
      /Ã‚|ÃŠ|ÃŽ|Ã"|Ã›/  // Circunflejos
    ];

    return patronesProblema.some(patron => patron.test(texto));
  };

  // Función para mostrar advertencia si se detectan problemas de codificación
  const verificarYMostrarAdvertencia = (datos) => {
    const tieneProblemas = datos.some(fila =>
      fila.some(celda => detectarProblemasCodificacion(celda))
    );

    if (tieneProblemas) {
      // Se detectaron problemas de codificación en el archivo. Se aplicarán correcciones automáticas.
    }

    return tieneProblemas;
  };

  // Resetear todo al cerrar
  const handleClose = () => {
    setStep(1);
    setFile(null);
    setExcelData([]);
    setExcelColumns([]);
    setColumnMapping({});
    setMappedData([]);
    setErrors([]);
    setStartRow(1);
    setCorreccionesAplicadas(false);
    onClose();
  };

  // Procesar archivo Excel
  const handleFileUpload = (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const workbook = XLSX.read(event.target.result, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        // Obtener el rango completo de la hoja para detectar todas las columnas
        const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
        const maxCol = range.e.c; // Última columna con datos
        const maxRow = range.e.r; // Última fila con datos

        // Convertir toda la hoja a array 2D, incluyendo columnas vacías
        const data = [];
        for (let row = 0; row <= maxRow; row++) {
          const rowData = [];
          for (let col = 0; col <= maxCol; col++) {
            const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
            const cell = worksheet[cellAddress];
            rowData[col] = cell ? cell.v : undefined;
          }
          data.push(rowData);
        }

        if (data.length === 0) {
          setErrors(['El archivo está vacío']);
          return;
        }

        // Usar la fila especificada como encabezados (startRow - 1 porque es 0-indexed)
        const headerRowIndex = startRow - 1;
        const headerRow = data[headerRowIndex] || [];

        // Crear headers para todas las columnas desde A hasta la última columna detectada
        const headers = [];
        for (let i = 0; i <= maxCol; i++) {
          const headerValue = headerRow[i]?.toString() || `Columna ${String.fromCharCode(65 + i)}`;
          headers.push(headerValue);
        }

        // Resto de filas como datos (desde startRow + 1)
        const rows = data.slice(startRow).filter(row => row.some(cell => cell !== null && cell !== undefined && cell !== ''));

        // Verificar si hay problemas de codificación
        const tieneProblemasCodificacion = verificarYMostrarAdvertencia(rows);

        // Corregir problemas de codificación en headers y datos
        const headersCorregidos = headers.map(corregirCaracteres);
        const rowsCorregidos = procesarDatosConCorreccion(rows);

        setExcelColumns(headersCorregidos);
        setExcelData(rowsCorregidos);

        // Mostrar advertencia si se detectaron problemas
        if (tieneProblemasCodificacion) {
          setErrors(['⚠️ Se detectaron problemas de codificación en el archivo. Se han aplicado correcciones automáticas.']);
          setCorreccionesAplicadas(true);
        } else {
          setErrors([]);
          setCorreccionesAplicadas(false);
        }

        // Aplicar mapeo por defecto si existe y columnMapping está vacío
        if (Object.keys(defaultColumnMapping).length > 0 && Object.keys(columnMapping).length === 0) {
          setColumnMapping(defaultColumnMapping);
        }

        setStep(2); // Pasar al mapeo
      } catch (error) {
        setErrors(['Error al procesar el archivo. Asegúrate de que sea un archivo Excel válido.']);
        console.error('Error procesando Excel:', error);
      }
    };

    reader.readAsBinaryString(uploadedFile);
  };

  // Reprocesar archivo cuando cambie la fila de inicio
  const reprocessFile = () => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const workbook = XLSX.read(event.target.result, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        // Obtener el rango completo de la hoja para detectar todas las columnas
        const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:A1');
        const maxCol = range.e.c; // Última columna con datos
        const maxRow = range.e.r; // Última fila con datos

        // Convertir toda la hoja a array 2D, incluyendo columnas vacías
        const data = [];
        for (let row = 0; row <= maxRow; row++) {
          const rowData = [];
          for (let col = 0; col <= maxCol; col++) {
            const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
            const cell = worksheet[cellAddress];
            rowData[col] = cell ? cell.v : undefined;
          }
          data.push(rowData);
        }

        if (data.length === 0) {
          setErrors(['El archivo está vacío']);
          return;
        }

        // Usar la fila especificada como encabezados
        const headerRowIndex = startRow - 1;
        const headerRow = data[headerRowIndex] || [];

        // Crear headers para todas las columnas detectadas (hasta la última columna con datos)
        const headers = [];
        for (let i = 0; i <= maxCol; i++) {
          const headerValue = headerRow[i]?.toString() || `Columna ${String.fromCharCode(65 + i)}`;
          headers.push(headerValue);
        }

        // Resto de filas como datos
        const rows = data.slice(startRow).filter(row => row.some(cell => cell !== null && cell !== undefined && cell !== ''));

        // Verificar si hay problemas de codificación
        const tieneProblemasCodificacion = verificarYMostrarAdvertencia(rows);

        // Corregir problemas de codificación en headers y datos
        const headersCorregidos = headers.map(corregirCaracteres);
        const rowsCorregidos = procesarDatosConCorreccion(rows);

        setExcelColumns(headersCorregidos);
        setExcelData(rowsCorregidos);

        // Aplicar mapeo por defecto si existe, de lo contrario limpiar mapeo
        if (Object.keys(defaultColumnMapping).length > 0) {
          setColumnMapping(defaultColumnMapping);
        } else {
          setColumnMapping({}); // Limpiar mapeo al cambiar fila de inicio
        }

        // Mostrar advertencia si se detectaron problemas
        if (tieneProblemasCodificacion) {
          setErrors(['⚠️ Se detectaron problemas de codificación en el archivo. Se han aplicado correcciones automáticas.']);
          setCorreccionesAplicadas(true);
        } else {
          setErrors([]);
          setCorreccionesAplicadas(false);
        }
      } catch (error) {
        setErrors(['Error al reprocesar el archivo']);
        console.error('Error reprocesando Excel:', error);
      }
    };

    reader.readAsBinaryString(file);
  };

  // Actualizar mapeo de columna
  const handleColumnMapping = (fieldKey, columnIndex) => {
    setColumnMapping(prev => ({
      ...prev,
      [fieldKey]: columnIndex
    }));

    // Limpiar errores cuando el usuario haga cambios
    if (errors.length > 0) {
      setErrors([]);
    }
  };

  // Validar que no haya columnas duplicadas
  const validateColumnMapping = () => {
    const mappedColumns = Object.values(columnMapping).filter(index => index !== undefined);
    const uniqueColumns = new Set(mappedColumns);

    if (mappedColumns.length !== uniqueColumns.size) {
      // Encontrar las columnas duplicadas
      const duplicates = [];
      const columnCounts = {};

      Object.entries(columnMapping).forEach(([fieldKey, columnIndex]) => {
        if (columnIndex !== undefined) {
          if (columnCounts[columnIndex]) {
            columnCounts[columnIndex].push(fieldKey);
          } else {
            columnCounts[columnIndex] = [fieldKey];
          }
        }
      });

      Object.entries(columnCounts).forEach(([columnIndex, fieldKeys]) => {
        if (fieldKeys.length > 1) {
          const columnName = excelColumns[parseInt(columnIndex)];
          const fieldNames = fieldKeys.map(key =>
            fieldDefinitions.find(f => f.key === key)?.label || key
          );
          duplicates.push(`La columna "${columnName}" está asignada a: ${fieldNames.join(', ')}`);
        }
      });

      setErrors(['❌ Error: Columnas duplicadas detectadas:', ...duplicates]);
      return false;
    }

    setErrors([]);
    return true;
  };

  // Validar mapeo y procesar datos
  const handleProcessMapping = () => {
    const newErrors = [];

    // Validar campos requeridos
    fieldDefinitions.forEach(field => {
      if (field.required && columnMapping[field.key] === undefined) {
        newErrors.push(`El campo "${field.label}" es requerido`);
      }
    });

    // Validar columnas duplicadas
    if (!validateColumnMapping()) {
      return;
    }

    if (newErrors.length > 0) {
      setErrors(newErrors);
      return;
    }

    // Mapear datos según la configuración
    const processed = excelData.map((row, rowIndex) => {
      const mappedRow = { _rowIndex: rowIndex };

      fieldDefinitions.forEach(field => {
        const columnIndex = columnMapping[field.key];
        if (columnIndex !== undefined) {
          // Obtener valor de la columna (puede ser undefined si la columna no existe)
          let value = row[columnIndex];

          // Aplicar transformación si existe
          if (field.transform && typeof field.transform === 'function') {
            value = field.transform(value);
          }

          // Solo asignar si el valor no es undefined o si es un campo requerido
          if (value !== undefined || field.required) {
            mappedRow[field.key] = value;
          }
        }
      });

      return mappedRow;
    });

    setMappedData(processed);
    setErrors([]);
    setStep(3); // Pasar al preview

    // Notificar al padre
    if (onDataProcessed) {
      onDataProcessed(processed);
    }
  };

  // Renderizar paso 1: Carga de archivo
  const renderUploadStep = () => (
    <div className={styles.stepContent}>
      <div className={styles.uploadArea}>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept=".xlsx,.xls"
          className={styles.fileInput}
          id="excelFileInput"
        />
        <label htmlFor="excelFileInput" className={styles.uploadLabel}>
          <div className={styles.uploadIcon}>📁</div>
          <div className={styles.uploadText}>
            <p className={styles.uploadTitle}>Haz clic para seleccionar un archivo</p>
            <p className={styles.uploadSubtitle}>o arrastra y suelta aquí</p>
            <p className={styles.uploadFormats}>Formatos soportados: .xlsx, .xls</p>
          </div>
        </label>
      </div>

      {file && (
        <div className={styles.fileInfo}>
          <span className={styles.fileName}>📄 {file.name}</span>
          <span className={styles.fileSize}>({(file.size / 1024).toFixed(2)} KB)</span>
        </div>
      )}

    </div>
  );

  // Renderizar paso 2: Mapeo de columnas
  const renderMappingStep = () => {
    // Obtener columnas ya utilizadas
    const usedColumns = Object.values(columnMapping).filter(index => index !== undefined);

    return (
      <div className={styles.stepContent}>
        <div className={styles.mappingInstructions}>
          <p>Asigna cada campo a la columna correspondiente de tu Excel. Puedes usar cualquier columna para cualquier campo.</p>
        </div>

        <div className={styles.startRowSection}>
          <label className={styles.startRowLabel}>
            Fila desde la cual empezar a leer:
          </label>
          <div className={styles.startRowControl}>
            <input
              type="number"
              min="1"
              max="100"
              value={startRow}
              onChange={(e) => {
                const newStartRow = parseInt(e.target.value) || 1;
                setStartRow(newStartRow);
                // Reprocesar archivo cuando cambie la fila de inicio
                setTimeout(() => {
                  reprocessFile();
                }, 300);
              }}
              className={styles.startRowInput}
              placeholder="1"
            />
            <span className={styles.startRowHelp}>
              (1 = Primera fila, 2 = Segunda fila, etc.)
            </span>
          </div>

          <div className={styles.debugInfo}>
            <p><strong>🔍 Debug Info:</strong></p>
            <p>• Headers detectados: {excelColumns.length} columnas</p>
            <p>• Filas de datos: {excelData.length} registros</p>
            <p>• Revisa la consola para ver la estructura completa</p>
          </div>
        </div>


        <div className={styles.mappingTable}>
          <div className={styles.mappingTableHeader}>
            <div className={styles.mappingTableHeaderCell}>Campo</div>
            <div className={styles.mappingTableHeaderCell}>Columna</div>
          </div>

          <div className={styles.mappingTableBody}>
            {fieldDefinitions.map(field => {
              const selectedColumn = columnMapping[field.key];

              return (
                <div key={field.key} className={styles.mappingTableRow}>
                  <div className={styles.mappingTableFieldCell}>
                    <div className={styles.fieldInfo}>
                      <label className={styles.fieldLabel}>
                        {field.label}
                        {field.required && <span className={styles.required}>*</span>}
                      </label>
                      {field.description && (
                        <span className={styles.fieldDescription}>{field.description}</span>
                      )}
                    </div>
                  </div>

                  <div className={styles.mappingTableColumnCell}>
                    <div className={styles.columnSelectContainer}>
                      <select
                        value={columnMapping[field.key] ?? ''}
                        onChange={(e) => handleColumnMapping(field.key, e.target.value === '' ? undefined : parseInt(e.target.value))}
                        className={styles.columnSelect}
                      >
                        <option value="">-- Seleccionar --</option>
                        {excelColumns.map((col, idx) => {
                          const isUsed = usedColumns.includes(idx);
                          const isCurrentField = columnMapping[field.key] === idx;
                          const isDisabled = isUsed && !isCurrentField;
                          const columnLetter = String.fromCharCode(65 + idx);
                          const columnContent = col && col !== `Columna ${columnLetter}` ? col : '';

                          return (
                            <option
                              key={idx}
                              value={idx}
                              disabled={isDisabled}
                            >
                              {isDisabled
                                ? `Columna ${columnLetter}${columnContent ? ` (${columnContent})` : ''} - Ya utilizada`
                                : `Columna ${columnLetter}${columnContent ? ` (${columnContent})` : ''}`
                              }
                            </option>
                          );
                        })}
                      </select>

                      {selectedColumn !== undefined && (
                        <div className={styles.selectedColumnIndicator}>
                          <span className={styles.selectedColumnText}>
                            ✓ Columna {String.fromCharCode(65 + selectedColumn)}
                            {excelColumns[selectedColumn] && excelColumns[selectedColumn] !== `Columna ${String.fromCharCode(65 + selectedColumn)}` &&
                              ` (${excelColumns[selectedColumn]})`
                            }
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {usedColumns.length > 0 && (
          <div className={styles.usedColumnsInfo}>
            <span className={styles.usedColumnsLabel}>Columnas utilizadas:</span>
            <div className={styles.usedColumnsList}>
              {usedColumns.map(colIdx => {
                const columnLetter = String.fromCharCode(65 + colIdx);
                const columnContent = excelColumns[colIdx] && excelColumns[colIdx] !== `Columna ${columnLetter}` ? excelColumns[colIdx] : '';
                return (
                  <span key={colIdx} className={styles.usedColumnTag}>
                    Columna {columnLetter}{columnContent ? ` (${columnContent})` : ''}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className={styles.mappingActions}>
          <button onClick={() => setStep(1)} className={styles.btnSecondary}>
            ← Volver
          </button>
          <button onClick={handleProcessMapping} className={styles.btnPrimary}>
            Continuar al Preview →
          </button>
        </div>
      </div>
    );
  };

  // Renderizar paso 3: Preview de datos
  const renderPreviewStep = () => {
    const previewData = mappedData.slice(0, 50);

    return (
      <div className={styles.stepContent}>
        <div className={styles.previewHeader}>
          <p className={styles.previewInfo}>
            Mostrando {previewData.length} de {mappedData.length} registros
          </p>
          {correccionesAplicadas && (
            <div className={styles.correccionInfo}>
              <span className={styles.correccionIcon}>🔧</span>
              <span className={styles.correccionText}>
                Se aplicaron correcciones automáticas de codificación
              </span>
            </div>
          )}
        </div>

        <div className={styles.previewTable}>
          <table>
            <thead>
              <tr>
                <th>#</th>
                {fieldDefinitions.map(field => (
                  <th key={field.key}>{field.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {previewData.map((row, idx) => (
                <tr key={idx}>
                  <td>{idx + 1}</td>
                  {fieldDefinitions.map(field => (
                    <td key={field.key}>
                      {row[field.key]?.toString() || '-'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.previewActions}>
          <button onClick={() => setStep(2)} className={styles.btnSecondary}>
            ← Ajustar Mapeo
          </button>
          {actionButtons || (
            <button onClick={handleClose} className={styles.btnPrimary}>
              Cerrar
            </button>
          )}
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className={styles.modalOverlay} onClick={handleClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className={styles.modalHeader}>
          <h2 className={styles.modalTitle}>{title}</h2>
          <button className={styles.closeButton} onClick={handleClose}>
            ✕
          </button>
        </div>

        {/* Steps indicator */}
        <div className={styles.stepsIndicator}>
          <div className={`${styles.stepItem} ${step >= 1 ? styles.active : ''}`}>
            <div className={styles.stepNumber}>1</div>
            <span className={styles.stepLabel}>Cargar Archivo</span>
          </div>
          <div className={styles.stepLine}></div>
          <div className={`${styles.stepItem} ${step >= 2 ? styles.active : ''}`}>
            <div className={styles.stepNumber}>2</div>
            <span className={styles.stepLabel}>Mapear Columnas</span>
          </div>
          <div className={styles.stepLine}></div>
          <div className={`${styles.stepItem} ${step >= 3 ? styles.active : ''}`}>
            <div className={styles.stepNumber}>3</div>
            <span className={styles.stepLabel}>Preview</span>
          </div>
        </div>

        {/* Errors */}
        {errors.length > 0 && (
          <div className={styles.errors}>
            {errors.map((error, idx) => (
              <div key={idx} className={styles.error}>
                ⚠️ {error}
              </div>
            ))}
          </div>
        )}

        {/* Content */}
        <div className={styles.modalBody}>
          {step === 1 && renderUploadStep()}
          {step === 2 && renderMappingStep()}
          {step === 3 && renderPreviewStep()}
        </div>
      </div>
    </div>
  );
};

export default ExcelUploaderModal;

