/**
 * Lógica de cálculo de cajas para envíos
 * 
 * Determina cuántas guías se necesitan y qué caja usar para cada una
 * basándose en el peso de los productos y las características de las cajas disponibles
 */

interface Product {
  id: string;
  name: string;
  sku: string;
  weight: number; // en kg
  quantity: number;
  requiresOwnBox: boolean;
}

interface Box {
  id: string;
  name: string;
  weight: number; // peso máximo soportado en kg
  length: number; // cm
  height: number; // cm
  width: number; // cm
  volume: number; // cm³ (calculado)
}

interface ShipmentBox {
  box: Box;
  products: Array<{
    productId: string;
    productName: string;
    productSku: string;
    quantity: number;
    weight: number;
  }>;
  totalWeight: number;
  description: string;
}

export interface BoxCalculationResult {
  shipments: ShipmentBox[];
  totalShipments: number;
  canBeShipped: boolean;
  errors: string[];
}

/**
 * Calcula el volumen de una caja
 */
function calculateVolume(box: Box): number {
  return box.length * box.height * box.width;
}

/**
 * Ordena las cajas por capacidad (volumen) de menor a mayor
 */
function sortBoxesByVolume(boxes: Box[]): Box[] {
  return boxes
    .map(box => ({
      ...box,
      volume: calculateVolume(box),
    }))
    .sort((a, b) => a.volume - b.volume);
}

/**
 * Encuentra la caja más pequeña que soporte el peso dado
 */
function findSuitableBox(weight: number, boxes: Box[]): Box | null {
  const sortedBoxes = sortBoxesByVolume(boxes);
  
  for (const box of sortedBoxes) {
    if (box.weight >= weight) {
      return box;
    }
  }
  
  return null; // No hay ninguna caja que soporte el peso
}

/**
 * Divide productos en grupos que caben en cajas disponibles
 */
function divideProductsIntoBoxes(
  products: Array<{ productId: string; productName: string; productSku: string; quantity: number; weight: number }>,
  boxes: Box[]
): ShipmentBox[] {
  const result: ShipmentBox[] = [];
  const sortedBoxes = sortBoxesByVolume(boxes);
  const maxBoxWeight = Math.max(...sortedBoxes.map(b => b.weight));

  let remainingProducts = [...products];

  while (remainingProducts.length > 0) {
    let currentWeight = 0;
    const currentProducts: typeof products = [];
    const newRemaining: typeof products = [];

    for (const product of remainingProducts) {
      const productTotalWeight = product.weight * product.quantity;

      if (currentWeight + productTotalWeight <= maxBoxWeight) {
        currentProducts.push(product);
        currentWeight += productTotalWeight;
      } else {
        // Si el producto es demasiado pesado, dividirlo
        if (currentWeight === 0) {
          // Este es el primer producto y es demasiado pesado
          // Calculamos cuántas unidades caben
          const unitsPerBox = Math.floor(maxBoxWeight / product.weight);

          if (unitsPerBox === 0) {
            // El producto individual es más pesado que la caja más grande
            throw new Error(
              `El producto "${product.productName}" (${product.weight}kg) es demasiado pesado para cualquier caja disponible (max ${maxBoxWeight}kg)`
            );
          }

          currentProducts.push({
            ...product,
            quantity: unitsPerBox,
          });
          currentWeight += product.weight * unitsPerBox;

          // Guardar el resto para la siguiente iteración
          if (product.quantity > unitsPerBox) {
            newRemaining.push({
              ...product,
              quantity: product.quantity - unitsPerBox,
            });
          }
        } else {
          // No cabe más en esta caja, lo dejamos para la siguiente
          newRemaining.push(product);
        }
      }
    }

    if (currentProducts.length > 0) {
      const suitableBox = findSuitableBox(currentWeight, sortedBoxes);

      if (!suitableBox) {
        throw new Error(`No se encontró una caja adecuada para ${currentWeight}kg`);
      }

      const description = currentProducts
        .map(p => `${p.quantity}x ${p.productName}`)
        .join(', ');

      result.push({
        box: suitableBox,
        products: currentProducts,
        totalWeight: currentWeight,
        description,
      });
    }

    remainingProducts = newRemaining;

    // Protección contra loops infinitos
    if (remainingProducts.length > 0 && currentProducts.length === 0) {
      throw new Error('Error interno: no se pudieron procesar todos los productos');
    }
  }

  return result;
}

/**
 * Calcula las cajas necesarias para un pedido
 * 
 * @param cartProducts - Productos en el carrito con cantidades
 * @param availableBoxes - Cajas configuradas por el tenant
 * @returns Resultado del cálculo con los envíos necesarios
 */
export function calculateBoxesForShipment(
  cartProducts: Product[],
  availableBoxes: Box[]
): BoxCalculationResult {
  const errors: string[] = [];

  try {
    // Validar que hay cajas disponibles
    if (availableBoxes.length === 0) {
      return {
        shipments: [],
        totalShipments: 0,
        canBeShipped: false,
        errors: ['No hay cajas configuradas para envíos'],
      };
    }

    // Validar que todos los productos tienen peso
    const productsWithoutWeight = cartProducts.filter(p => !p.weight || p.weight <= 0);
    if (productsWithoutWeight.length > 0) {
      errors.push(
        `Los siguientes productos no tienen peso configurado: ${productsWithoutWeight.map(p => p.name).join(', ')}`
      );
      return {
        shipments: [],
        totalShipments: 0,
        canBeShipped: false,
        errors,
      };
    }

    const shipments: ShipmentBox[] = [];

    // 1. Separar productos que requieren su propia caja
    const productsRequiringOwnBox = cartProducts.filter(p => p.requiresOwnBox);
    const regularProducts = cartProducts.filter(p => !p.requiresOwnBox);

    // 2. Procesar productos que requieren caja propia (1 producto = 1 guía por unidad)
    for (const product of productsRequiringOwnBox) {
      for (let i = 0; i < product.quantity; i++) {
        const box = findSuitableBox(product.weight, availableBoxes);

        if (!box) {
          errors.push(
            `El producto "${product.name}" (${product.weight}kg) requiere caja propia pero no hay ninguna caja disponible que lo soporte`
          );
          return {
            shipments: [],
            totalShipments: 0,
            canBeShipped: false,
            errors,
          };
        }

        shipments.push({
          box,
          products: [
            {
              productId: product.id,
              productName: product.name,
              productSku: product.sku,
              quantity: 1,
              weight: product.weight,
            },
          ],
          totalWeight: product.weight,
          description: `1x ${product.name} (requiere caja propia)`,
        });
      }
    }

    // 3. Procesar productos regulares (pueden compartir caja)
    if (regularProducts.length > 0) {
      // Expandir productos a items individuales con su peso
      const productItems = regularProducts.flatMap(p =>
        Array(p.quantity)
          .fill(null)
          .map(() => ({
            productId: p.id,
            productName: p.name,
            productSku: p.sku,
            quantity: 1,
            weight: p.weight,
          }))
      );

      // Agrupar por producto para optimizar
      const groupedProducts = productItems.reduce((acc, item) => {
        const existing = acc.find(p => p.productId === item.productId);
        if (existing) {
          existing.quantity += 1;
        } else {
          acc.push({ ...item });
        }
        return acc;
      }, [] as typeof productItems);

      const regularShipments = divideProductsIntoBoxes(groupedProducts, availableBoxes);
      shipments.push(...regularShipments);
    }

    return {
      shipments,
      totalShipments: shipments.length,
      canBeShipped: true,
      errors: [],
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Error desconocido al calcular cajas';
    return {
      shipments: [],
      totalShipments: 0,
      canBeShipped: false,
      errors: [errorMessage],
    };
  }
}

/**
 * Calcula el peso total de un carrito
 */
export function calculateTotalWeight(products: Product[]): number {
  return products.reduce((total, product) => {
    return total + (product.weight * product.quantity);
  }, 0);
}

/**
 * Valida si un conjunto de productos puede ser enviado con las cajas disponibles
 */
export function canProductsBeShipped(products: Product[], boxes: Box[]): {
  canShip: boolean;
  reason?: string;
} {
  if (boxes.length === 0) {
    return {
      canShip: false,
      reason: 'No hay cajas configuradas',
    };
  }

  const productsWithoutWeight = products.filter(p => !p.weight || p.weight <= 0);
  if (productsWithoutWeight.length > 0) {
    return {
      canShip: false,
      reason: `Productos sin peso: ${productsWithoutWeight.map(p => p.name).join(', ')}`,
    };
  }

  const maxBoxWeight = Math.max(...boxes.map(b => b.weight));
  const tooHeavyProducts = products.filter(p => p.weight > maxBoxWeight);

  if (tooHeavyProducts.length > 0) {
    return {
      canShip: false,
      reason: `Productos demasiado pesados: ${tooHeavyProducts.map(p => p.name).join(', ')}`,
    };
  }

  return { canShip: true };
}

