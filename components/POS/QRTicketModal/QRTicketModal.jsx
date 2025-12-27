'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { QrCode, X, CreditCard } from 'lucide-react';
// import { useLazyQuery, useMutation } from '@apollo/client'; // Temporalmente comentado
// import { GET_TRANSACCION_ID_TEMPORAL } from '../../../graphql/queries/transacciones'; // Temporalmente comentado
// import { LIQUIDAR_TICKET_QR } from '../../../graphql/mutations/ventas'; // Temporalmente comentado
// import { useUserData } from '../../../hooks/useUserData'; // Temporalmente comentado
import { v4 as uuidv4 } from 'uuid';
import Alert from '../../UI/Alert/Alert';
import styles from './QRTicketModal.module.css';

const QRTicketModal = ({ isOpen, onClose, onLiquidateSuccess, onAutocompletePOS }) => {
  const [idTemporal, setIdTemporal] = useState('');
  const [transaccion, setTransaccion] = useState(null);
  const [alert, setAlert] = useState({ open: false, type: 'info', title: '', message: '' });
  const [isLiquidating, setIsLiquidating] = useState(false);
  const inputRef = useRef(null);

  // Mock de datos del usuario actual
  const userData = {
    id: 1,
    name: 'Admin POS',
    email: 'admin@pos.com'
  };

  // Estados mock para loading
  const [loadingTransaccion, setLoadingTransaccion] = useState(false);
  const [loadingLiquidacion, setLoadingLiquidacion] = useState(false);

  // Función mock para buscar transacción
  const getTransaccion = useCallback(async (idTemporal) => {
    setLoadingTransaccion(true);

    try {
      // Simular delay de API
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Simular datos de transacción encontrada
      const mockTransaccionData = {
        id: Date.now(),
        id_temporal: idTemporal,
        cliente: {
          nombre: 'Cliente QR',
          email: 'cliente@qr.com'
        },
        items: [
          {
            producto: { nombre: 'Producto QR', precio: 25 },
            cantidad: 2,
            precio: 25,
            total: 50
          }
        ],
        subtotal: 50,
        total: 50,
        fecha: new Date().toISOString()
      };

      handleTransaccionFound(mockTransaccionData);
    } catch (error) {
      console.error('Error buscando transacción:', error);
      showAlert('error', 'Error', 'Error al buscar la transacción.');
      resetForm();
    } finally {
      setLoadingTransaccion(false);
    }
  }, []);

  // Función mock para liquidar ticket
  const liquidarTicket = useCallback(async (variables) => {
    setLoadingLiquidacion(true);

    try {
      // Simular delay de API
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Simular respuesta exitosa
      const mockTransaccionActualizada = {
        id: Date.now(),
        id_temporal: variables.id_temporal,
        estado: 'liquidado',
        fecha_liquidacion: new Date().toISOString()
      };

      showAlert('success', 'Venta liquidada', 'La venta ha sido liquidada exitosamente.');

      // Llamar callback de éxito
      if (onLiquidateSuccess) {
        onLiquidateSuccess(mockTransaccionActualizada);
      }

      // Cerrar modal después de un breve delay
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (error) {
      console.error('Error al liquidar venta:', error);
      showAlert('error', 'Error', error.message || 'Error al liquidar la venta. Inténtalo de nuevo.');
    } finally {
      setLoadingLiquidacion(false);
    }
  }, [onLiquidateSuccess, onClose]);

  // Enfocar el input cuando se abre el modal
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => {
        inputRef.current.focus();
      }, 100);
    }
  }, [isOpen]);

  // Limpiar estado cuando se cierra el modal
  useEffect(() => {
    if (!isOpen) {
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setIdTemporal('');
    setTransaccion(null);
    setIsLiquidating(false);
  };

  const showAlert = (type, title, message) => {
    setAlert({ open: true, type, title, message });
  };

  const closeAlert = () => {
    setAlert(prev => ({ ...prev, open: false }));
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setIdTemporal(value);
  };

  const handleInputKeyPress = (e) => {
    if (e.key === 'Enter' && idTemporal.trim()) {
      buscarTransaccion();
    }
  };

  const buscarTransaccion = () => {
    if (!idTemporal.trim()) {
      showAlert('warning', 'Campo requerido', 'Por favor, escanea o ingresa el código del ticket.');
      return;
    }

    getTransaccion({
      variables: { id_temporal: idTemporal.trim() }
    });
  };

  const handleTransaccionFound = (transaccionData) => {
    const estatus = transaccionData.cxp_cxc;
    const tipo = transaccionData.tipo;

    // Validar si es una venta_receta ya liquidada
    if (tipo === 'venta_receta' && estatus === 'liquidado') {
      showAlert('warning', 'Ticket ya procesado', 'Este ticket ya fue liquidado anteriormente y no puede ser procesado nuevamente.');
      resetForm();
      return;
    }

    // Validar si es una venta_receta con estatus incorrecto
    if (tipo === 'venta_receta' && estatus !== 'pagar') {
      showAlert('error', 'Ticket no válido', 'Este ticket no está listo para ser liquidado. Estado actual: ' + estatus);
      resetForm();
      return;
    }

    // Si es tipo "Receta", autocompletar el POS
    if (tipo === 'Receta') {
      handleAutocompletePOS(transaccionData);
      return;
    }

    // Si es venta_receta con estatus "pagar", mostrar para liquidar
    if (tipo === 'venta_receta' && estatus === 'pagar') {
      setTransaccion(transaccionData);
      showAlert('success', 'Ticket encontrado', 'Ticket válido encontrado. Revisa los productos y procede a liquidar.');
      return;
    }

    // Cualquier otro caso
    showAlert('error', 'Tipo no soportado', 'Este tipo de ticket no es compatible con esta funcionalidad.');
    resetForm();
  };

  const handleAutocompletePOS = (recetaData) => {
    // Preparar los productos para autocompletar
    const productos = recetaData.st_transacciones_conceptos.map(concepto => ({
      id: uuidv4(),
      codigo: concepto.codigo,
      nombre: concepto.nombre,
      cantidad: concepto.cantidad,
      precio: concepto.costo,
      producto: concepto.st_producto.id,
      subtotal: concepto.cantidad * concepto.costo
    }));

    // Preparar datos del cliente si existe
    const cliente = recetaData.cliente_usuario ? {
      id: recetaData.cliente_usuario.id,
      nombre: recetaData.cliente_usuario.nombre
    } : null;

    // Calcular total
    const total = productos.reduce((sum, producto) => sum + producto.subtotal, 0);

    // Llamar callback para autocompletar el POS
    if (onAutocompletePOS) {
      onAutocompletePOS({
        productos,
        cliente,
        total,
        recetaId: recetaData.id_temporal
      });
    }

    showAlert('success', 'Receta cargada', 'La receta ha sido cargada en el punto de venta. Procede a finalizar la compra.');

    // Cerrar modal después de un breve delay
    setTimeout(() => {
      onClose();
    }, 1500);
  };

  const handleLiquidarVenta = async () => {
    if (!transaccion || !userData.id) {
      showAlert('error', 'Error', 'No se puede procesar la liquidación. Faltan datos requeridos.');
      return;
    }

    setIsLiquidating(true);

    try {
      // Actualizar la transacción existente cambiando solo el estatus
      const input = {
        id: transaccion.id, // Usar el ID real para actualizar
        id_temporal: transaccion.id_temporal,
        tipo: transaccion.tipo,
        fecha: transaccion.fecha,
        total: Number(transaccion.total) || 0,
        abonado: Number(transaccion.abonado) || 0,
        recibido: Number(transaccion.recibido) || 0,
        devuelto: Number(transaccion.devuelto) || 0,
        moneda: transaccion.moneda,
        cxp_cxc: 'liquidado', // Cambiar estatus a liquidado
        vendedor: Number(transaccion.vendedor) || null, // Mantener vendedor original
        cliente: Number(transaccion.cliente) || null, // Mantener cliente original

        // Actualizar inventario - restar de apartados
        st_transacciones_conceptos: {
          upsert: transaccion.st_transacciones_conceptos.map(concepto => ({
            id: concepto.id,
            id_temporal: concepto.id,
            codigo: concepto.codigo,
            nombre: concepto.nombre,
            cantidad: Number(concepto.cantidad) || 0,
            costo: Number(concepto.costo) || 0,
            st_producto: {
              upsert: [{
                id: Number(concepto.st_producto.id) || null,
                st_productos_almacenes: {
                  upsert: concepto.st_producto.st_productos_almacenes?.map(almacen => ({
                    id_temporal: almacen.id_temporal, // ID temporal del almacén
                    // Restar tanto de cantidad como de apartados
                    cantidad: Math.max(0, (Number(almacen.cantidad) || 0) - (Number(concepto.cantidad) || 0)),
                    apartados: Math.max(0, (Number(almacen.apartados) || 0) - (Number(concepto.cantidad) || 0))
                  })) || []
                }
              }]
            }
          }))
        }
      };

      await liquidarTicket({
        variables: { input }
      });

    } catch (error) {
      console.error('Error al liquidar venta:', error);
      showAlert('error', 'Error', 'Error al liquidar la venta. Inténtalo de nuevo.');
    } finally {
      setIsLiquidating(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN'
    }).format(amount || 0);
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <div className={styles.headerContent}>
            <QrCode size={24} />
            <h2>Liquidar Ticket con QR</h2>
          </div>
          <button
            className={styles.closeButton}
            onClick={onClose}
            disabled={isLiquidating}
          >
            <X size={20} />
          </button>
        </div>

        <div className={styles.content}>
          {!transaccion ? (
            <div className={styles.scanSection}>
              <p className={styles.instruction}>
                Escanea el código QR del ticket o ingresa el código manualmente:
              </p>

              <div className={styles.inputContainer}>
                <input
                  ref={inputRef}
                  type="text"
                  value={idTemporal}
                  onChange={handleInputChange}
                  onKeyPress={handleInputKeyPress}
                  placeholder="Código del ticket..."
                  className={styles.qrInput}
                  disabled={loadingTransaccion}
                />
                <button
                  onClick={buscarTransaccion}
                  disabled={loadingTransaccion || !idTemporal.trim()}
                  className={styles.searchButton}
                >
                  {loadingTransaccion ? 'Buscando...' : 'Buscar'}
                </button>
              </div>

              <div className={styles.helpText}>
                <small>
                  El escáner automáticamente ingresará el código y presionará Enter
                </small>
              </div>
            </div>
          ) : (
            <div className={styles.ticketDetails}>
              <div className={styles.ticketHeader}>
                <h3>Detalles del Ticket</h3>
                <div className={styles.ticketInfo}>
                  <p><strong>ID:</strong> {transaccion.id_temporal}</p>
                  <p><strong>Fecha:</strong> {new Date(transaccion.fecha).toLocaleDateString()}</p>
                  <p><strong>Doctor:</strong> {transaccion.ac_usuario?.nombre} {transaccion.ac_usuario?.apellido_paterno}</p>
                  {transaccion.cliente_usuario && (
                    <p><strong>Cliente:</strong> {transaccion.cliente_usuario.nombre} {transaccion.cliente_usuario.apellido_paterno}</p>
                  )}
                  <p><strong>Total:</strong> {formatCurrency(transaccion.total)}</p>
                </div>
              </div>

              <div className={styles.products}>
                <h4>Productos a liquidar:</h4>
                <div className={styles.productsList}>
                  {transaccion.st_transacciones_conceptos?.map((concepto) => (
                    <div key={concepto.id} className={styles.productItem}>
                      <div className={styles.productInfo}>
                        <span className={styles.productName}>{concepto.nombre}</span>
                        <span className={styles.productCode}>Código: {concepto.codigo}</span>
                      </div>
                      <div className={styles.productDetails}>
                        <span className={styles.quantity}>Cantidad: {concepto.cantidad}</span>
                        <span className={styles.price}>{formatCurrency(concepto.costo)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {transaccion.tipo === 'venta_receta' ? (
                <div className={styles.infoSection}>
                  <div className={styles.infoRow}>
                    <span>✅ Esta venta ya fue pagada por el doctor</span>
                  </div>
                  <div className={styles.infoRow}>
                    <span>Proceder a entregar los productos y liquidar el ticket</span>
                  </div>
                </div>
              ) : (
                <div className={styles.totalSection}>
                  <div className={styles.totalRow}>
                    <span>Total a liquidar:</span>
                    <span className={styles.totalAmount}>{formatCurrency(transaccion.total)}</span>
                  </div>
                </div>
              )}

              <div className={styles.actions}>
                <button
                  onClick={() => setTransaccion(null)}
                  className={styles.backButton}
                  disabled={isLiquidating}
                >
                  Escanear otro ticket
                </button>
                <button
                  onClick={handleLiquidarVenta}
                  className={styles.liquidateButton}
                  disabled={isLiquidating || loadingLiquidacion}
                >
                  <CreditCard size={16} />
                  {(isLiquidating || loadingLiquidacion) ? 'Liquidando...' : 'Liquidar Venta'}
                </button>
              </div>
            </div>
          )}
        </div>

        <Alert
          open={alert.open}
          type={alert.type}
          title={alert.title}
          message={alert.message}
          onClose={closeAlert}
          autoCloseMs={3000}
        />
      </div>
    </div>
  );
};

export default QRTicketModal;

/*
INTEGRACIÓN FUTURA CON GRAPHQL:
- Descomentar las importaciones de @apollo/client
- Restaurar useUserData en lugar del mock
- Reemplazar las funciones mock getTransaccion y liquidarTicket con los hooks reales
- Restaurar la lógica original de onCompleted y onError
*/
