# PinDialog Component

Modal para ingreso de PIN de 4 dígitos con validación.

## Uso

```jsx
import PinDialog from '../../components/UI/PinDialog/PinDialog';

function MyComponent() {
  const [showPin, setShowPin] = useState(false);

  const handleConfirm = (pin) => {
    console.log('PIN ingresado:', pin); // "1234"
    
    // Validar PIN
    if (pin === '5421') {
      // PIN correcto
      setShowPin(false);
    } else {
      // PIN incorrecto
      alert('PIN incorrecto');
    }
  };

  return (
    <>
      <button onClick={() => setShowPin(true)}>
        Ingresar PIN
      </button>

      <PinDialog
        open={showPin}
        onConfirm={handleConfirm}
        onCancel={() => setShowPin(false)}
        loading={false}
        title="Ingresa tu PIN"
        description="Ingresa el código PIN de 4 dígitos"
      />
    </>
  );
}
```

## Props

| Prop | Tipo | Default | Descripción |
|------|------|---------|-------------|
| `open` | boolean | - | **Requerido**. Controla la visibilidad del modal |
| `onConfirm` | function | - | **Requerido**. Callback cuando se confirma el PIN. Recibe el PIN como string (ej: "1234") |
| `onCancel` | function | - | **Requerido**. Callback cuando se cancela |
| `loading` | boolean | `false` | Estado de carga. Deshabilita los inputs y botones |
| `title` | string | `'Ingresa el PIN de Aprobación'` | Título del modal |
| `description` | string | `'Ingresa el código PIN de 4 dígitos para aprobar esta remisión'` | Descripción debajo del título |

## Características

### ✨ UX Mejorada

- **Auto-focus**: Al abrir, el primer input recibe focus automáticamente
- **Auto-avance**: Al ingresar un dígito, avanza automáticamente al siguiente input
- **Backspace inteligente**: Al borrar, retrocede al input anterior
- **Paste support**: Permite pegar un PIN de 4 dígitos
- **Enter para confirmar**: Presionar Enter envía el formulario

### 🎨 Estilos

- Inputs grandes y fáciles de ver (64x64px en desktop, 56x56px en mobile)
- Animación suave al abrir/cerrar
- Focus states claros
- Validación visual (borde rojo si hay error)
- Responsive design

### 🔒 Seguridad

- Solo acepta números (0-9)
- Máximo 1 carácter por input
- Validación de longitud (debe ser 4 dígitos)
- Deshabilita inputs durante carga
- Se limpia automáticamente al cerrar

## Ejemplos

### Ejemplo Básico

```jsx
<PinDialog
  open={showDialog}
  onConfirm={(pin) => console.log(pin)}
  onCancel={() => setShowDialog(false)}
/>
```

### Con Validación Personalizada

```jsx
const CORRECT_PIN = '5421';

const handleConfirm = (pin) => {
  if (pin === CORRECT_PIN) {
    showAlert('success', 'PIN correcto');
    setShowDialog(false);
  } else {
    showAlert('error', 'PIN incorrecto');
  }
};

<PinDialog
  open={showDialog}
  onConfirm={handleConfirm}
  onCancel={() => setShowDialog(false)}
  title="Verificación de Seguridad"
  description="Ingresa tu PIN para continuar"
/>
```

### Con Estado de Carga

```jsx
const [loading, setLoading] = useState(false);

const handleConfirm = async (pin) => {
  setLoading(true);
  
  try {
    await validatePinOnServer(pin);
    showAlert('success', 'PIN verificado');
    setShowDialog(false);
  } catch (error) {
    showAlert('error', 'Error al verificar PIN');
  } finally {
    setLoading(false);
  }
};

<PinDialog
  open={showDialog}
  onConfirm={handleConfirm}
  onCancel={() => setShowDialog(false)}
  loading={loading}
/>
```

## Notas de Implementación

### PIN por Defecto
El componente NO valida el PIN internamente. La validación debe hacerse en el callback `onConfirm`.

### Limpieza Automática
El componente limpia automáticamente los inputs cuando se cierra (`open` cambia a `false`).

### Accesibilidad
- Usa `inputMode="numeric"` para mostrar teclado numérico en móviles
- Navegación con teclado completa (Tab, Shift+Tab, Backspace, Enter)
- Focus states claros

### Responsive
- Desktop: Inputs de 64x64px
- Mobile: Inputs de 56x56px, botones de ancho completo

## Integración con Sistema de Aprobación

En el contexto de aprobación de remisiones:

```jsx
const CORRECT_PIN = '5421'; // Configurar según necesidad

const handleAprobar = () => {
  setShowPinDialog(true);
};

const handleConfirmPin = async (pin) => {
  if (pin !== CORRECT_PIN) {
    showAlert('error', 'PIN Incorrecto');
    setShowPinDialog(false);
    return;
  }

  // PIN correcto, proceder con aprobación
  try {
    await aprobarRemision();
    showAlert('success', 'Remisión aprobada');
    setShowPinDialog(false);
  } catch (error) {
    showAlert('error', 'Error al aprobar');
    setShowPinDialog(false);
  }
};

<PinDialog
  open={showPinDialog}
  onConfirm={handleConfirmPin}
  onCancel={() => setShowPinDialog(false)}
  loading={approvingLoading}
  title="Aprobar Remisión"
  description="Ingresa el PIN de autorización"
/>
```

