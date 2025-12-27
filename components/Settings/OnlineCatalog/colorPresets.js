// Presets de colores profesionales organizados por familias
// Cada preset incluye color primario y secundario que contrastan bien entre sí

export const COLOR_FAMILIES = {
  PASTEL: 'pastel',
  VIBRANTES: 'vibrantes',
  NEUTROS: 'neutros',
  FRIOS: 'frios',
  CALIDOS: 'calidos',
  MONOCROMATICOS: 'monocromaticos',
  ANALOGOS: 'analogos',
  COMPLEMENTARIOS: 'complementarios',
};

export const COLOR_PRESETS = {
  [COLOR_FAMILIES.PASTEL]: [
    {
      id: 'pastel-1',
      name: 'Rosa Suave',
      primaryColor: '#FFB6C1',
      secondaryColor: '#FFE4E1',
    },
    {
      id: 'pastel-2',
      name: 'Azul Cielo',
      primaryColor: '#87CEEB',
      secondaryColor: '#E0F6FF',
    },
    {
      id: 'pastel-3',
      name: 'Lavanda',
      primaryColor: '#E6E6FA',
      secondaryColor: '#F0E6FF',
    },
    {
      id: 'pastel-4',
      name: 'Menta Fresca',
      primaryColor: '#98FB98',
      secondaryColor: '#E0FFE0',
    },
    {
      id: 'pastel-5',
      name: 'Melocotón',
      primaryColor: '#FFDAB9',
      secondaryColor: '#FFF5E6',
    },
    {
      id: 'pastel-6',
      name: 'Lila Suave',
      primaryColor: '#DDA0DD',
      secondaryColor: '#F5E6FF',
    },
    {
      id: 'pastel-7',
      name: 'Amarillo Suave',
      primaryColor: '#FFFACD',
      secondaryColor: '#FFFFE0',
    },
    {
      id: 'pastel-8',
      name: 'Verde Manzana',
      primaryColor: '#98FB98',
      secondaryColor: '#F0FFF0',
    },
    {
      id: 'pastel-9',
      name: 'Coral Suave',
      primaryColor: '#FFB3BA',
      secondaryColor: '#FFDFBA',
    },
  ],
  [COLOR_FAMILIES.VIBRANTES]: [
    {
      id: 'vibrantes-1',
      name: 'Azul Eléctrico',
      primaryColor: '#0066FF',
      secondaryColor: '#4A90E2',
    },
    {
      id: 'vibrantes-2',
      name: 'Rojo Coral',
      primaryColor: '#FF4444',
      secondaryColor: '#FF6B6B',
    },
    {
      id: 'vibrantes-3',
      name: 'Verde Lima',
      primaryColor: '#32CD32',
      secondaryColor: '#7CFC00',
    },
    {
      id: 'vibrantes-4',
      name: 'Púrpura Intenso',
      primaryColor: '#8B00FF',
      secondaryColor: '#BA55D3',
    },
    {
      id: 'vibrantes-5',
      name: 'Naranja Vibrante',
      primaryColor: '#FF6600',
      secondaryColor: '#FF8C00',
    },
    {
      id: 'vibrantes-6',
      name: 'Rosa Fucsia',
      primaryColor: '#FF1493',
      secondaryColor: '#FF69B4',
    },
    {
      id: 'vibrantes-7',
      name: 'Amarillo Neón',
      primaryColor: '#FFFF00',
      secondaryColor: '#FFD700',
    },
    {
      id: 'vibrantes-8',
      name: 'Verde Esmeralda',
      primaryColor: '#00FF7F',
      secondaryColor: '#00FA9A',
    },
    {
      id: 'vibrantes-9',
      name: 'Cian Brillante',
      primaryColor: '#00FFFF',
      secondaryColor: '#00CED1',
    },
  ],
  [COLOR_FAMILIES.NEUTROS]: [
    {
      id: 'neutros-1',
      name: 'Beige Elegante',
      primaryColor: '#D2B48C',
      secondaryColor: '#F5E6D3',
    },
    {
      id: 'neutros-2',
      name: 'Gris Carbón',
      primaryColor: '#36454F',
      secondaryColor: '#708090',
    },
    {
      id: 'neutros-3',
      name: 'Marrón Tierra',
      primaryColor: '#8B4513',
      secondaryColor: '#CD853F',
    },
    {
      id: 'neutros-4',
      name: 'Arena',
      primaryColor: '#C2B280',
      secondaryColor: '#E6D8B3',
    },
    {
      id: 'neutros-5',
      name: 'Pizarra',
      primaryColor: '#2F4F4F',
      secondaryColor: '#778899',
    },
    {
      id: 'neutros-6',
      name: 'Taupe',
      primaryColor: '#8B7D6B',
      secondaryColor: '#C4B5A0',
    },
    {
      id: 'neutros-7',
      name: 'Gris Perla',
      primaryColor: '#C0C0C0',
      secondaryColor: '#E8E8E8',
    },
    {
      id: 'neutros-8',
      name: 'Café Latte',
      primaryColor: '#A0826D',
      secondaryColor: '#D4C4B0',
    },
    {
      id: 'neutros-9',
      name: 'Gris Antracita',
      primaryColor: '#2C2C2C',
      secondaryColor: '#5A5A5A',
    },
  ],
  [COLOR_FAMILIES.FRIOS]: [
    {
      id: 'frios-1',
      name: 'Azul Marino',
      primaryColor: '#000080',
      secondaryColor: '#4169E1',
    },
    {
      id: 'frios-2',
      name: 'Verde Esmeralda',
      primaryColor: '#008B8B',
      secondaryColor: '#20B2AA',
    },
    {
      id: 'frios-3',
      name: 'Índigo',
      primaryColor: '#4B0082',
      secondaryColor: '#6A5ACD',
    },
    {
      id: 'frios-4',
      name: 'Turquesa',
      primaryColor: '#00CED1',
      secondaryColor: '#48D1CC',
    },
    {
      id: 'frios-5',
      name: 'Cian Profundo',
      primaryColor: '#008B8B',
      secondaryColor: '#00CED1',
    },
    {
      id: 'frios-6',
      name: 'Verde Azulado',
      primaryColor: '#2E8B57',
      secondaryColor: '#66CDAA',
    },
    {
      id: 'frios-7',
      name: 'Azul Cobalto',
      primaryColor: '#0047AB',
      secondaryColor: '#5B9BD5',
    },
    {
      id: 'frios-8',
      name: 'Verde Agua',
      primaryColor: '#008080',
      secondaryColor: '#40E0D0',
    },
    {
      id: 'frios-9',
      name: 'Azul Acero',
      primaryColor: '#4682B4',
      secondaryColor: '#87CEEB',
    },
  ],
  [COLOR_FAMILIES.CALIDOS]: [
    {
      id: 'calidos-1',
      name: 'Rojo Terracota',
      primaryColor: '#CD5C5C',
      secondaryColor: '#F08080',
    },
    {
      id: 'calidos-2',
      name: 'Naranja Quemado',
      primaryColor: '#FF8C00',
      secondaryColor: '#FFA500',
    },
    {
      id: 'calidos-3',
      name: 'Amarillo Dorado',
      primaryColor: '#FFD700',
      secondaryColor: '#FFE55C',
    },
    {
      id: 'calidos-4',
      name: 'Coral',
      primaryColor: '#FF7F50',
      secondaryColor: '#FFA07A',
    },
    {
      id: 'calidos-5',
      name: 'Bermellón',
      primaryColor: '#DC143C',
      secondaryColor: '#FF6347',
    },
    {
      id: 'calidos-6',
      name: 'Ámbar',
      primaryColor: '#FFBF00',
      secondaryColor: '#FFD700',
    },
    {
      id: 'calidos-7',
      name: 'Rojo Escarlata',
      primaryColor: '#FF2400',
      secondaryColor: '#FF6347',
    },
    {
      id: 'calidos-8',
      name: 'Naranja Melón',
      primaryColor: '#FFA500',
      secondaryColor: '#FFB347',
    },
    {
      id: 'calidos-9',
      name: 'Rosa Salmón',
      primaryColor: '#FA8072',
      secondaryColor: '#FFA07A',
    },
  ],
  [COLOR_FAMILIES.MONOCROMATICOS]: [
    {
      id: 'mono-1',
      name: 'Azul Monocromático',
      primaryColor: '#1E3A8A',
      secondaryColor: '#93C5FD',
    },
    {
      id: 'mono-2',
      name: 'Verde Monocromático',
      primaryColor: '#065F46',
      secondaryColor: '#6EE7B7',
    },
    {
      id: 'mono-3',
      name: 'Rojo Monocromático',
      primaryColor: '#991B1B',
      secondaryColor: '#FCA5A5',
    },
    {
      id: 'mono-4',
      name: 'Púrpura Monocromático',
      primaryColor: '#581C87',
      secondaryColor: '#C4B5FD',
    },
    {
      id: 'mono-5',
      name: 'Naranja Monocromático',
      primaryColor: '#9A3412',
      secondaryColor: '#FDBA74',
    },
    {
      id: 'mono-6',
      name: 'Gris Monocromático',
      primaryColor: '#1F2937',
      secondaryColor: '#9CA3AF',
    },
    {
      id: 'mono-7',
      name: 'Rosa Monocromático',
      primaryColor: '#9F1239',
      secondaryColor: '#F9A8D4',
    },
    {
      id: 'mono-8',
      name: 'Amarillo Monocromático',
      primaryColor: '#854D0E',
      secondaryColor: '#FDE047',
    },
  ],
  [COLOR_FAMILIES.ANALOGOS]: [
    {
      id: 'analogo-1',
      name: 'Azul-Verde',
      primaryColor: '#2563EB',
      secondaryColor: '#10B981',
    },
    {
      id: 'analogo-2',
      name: 'Verde-Amarillo',
      primaryColor: '#059669',
      secondaryColor: '#EAB308',
    },
    {
      id: 'analogo-3',
      name: 'Amarillo-Naranja',
      primaryColor: '#F59E0B',
      secondaryColor: '#F97316',
    },
    {
      id: 'analogo-4',
      name: 'Naranja-Rojo',
      primaryColor: '#EA580C',
      secondaryColor: '#DC2626',
    },
    {
      id: 'analogo-5',
      name: 'Rojo-Rosa',
      primaryColor: '#DC2626',
      secondaryColor: '#EC4899',
    },
    {
      id: 'analogo-6',
      name: 'Rosa-Púrpura',
      primaryColor: '#EC4899',
      secondaryColor: '#9333EA',
    },
    {
      id: 'analogo-7',
      name: 'Púrpura-Azul',
      primaryColor: '#9333EA',
      secondaryColor: '#3B82F6',
    },
    {
      id: 'analogo-8',
      name: 'Azul-Cian',
      primaryColor: '#0284C7',
      secondaryColor: '#06B6D4',
    },
  ],
  [COLOR_FAMILIES.COMPLEMENTARIOS]: [
    {
      id: 'complementario-1',
      name: 'Azul-Naranja',
      primaryColor: '#2563EB',
      secondaryColor: '#F97316',
    },
    {
      id: 'complementario-2',
      name: 'Rojo-Verde',
      primaryColor: '#DC2626',
      secondaryColor: '#10B981',
    },
    {
      id: 'complementario-3',
      name: 'Amarillo-Púrpura',
      primaryColor: '#EAB308',
      secondaryColor: '#9333EA',
    },
    {
      id: 'complementario-4',
      name: 'Verde-Rosa',
      primaryColor: '#059669',
      secondaryColor: '#EC4899',
    },
    {
      id: 'complementario-5',
      name: 'Naranja-Azul',
      primaryColor: '#F97316',
      secondaryColor: '#3B82F6',
    },
    {
      id: 'complementario-6',
      name: 'Púrpura-Amarillo',
      primaryColor: '#9333EA',
      secondaryColor: '#FDE047',
    },
    {
      id: 'complementario-7',
      name: 'Cian-Rojo',
      primaryColor: '#06B6D4',
      secondaryColor: '#EF4444',
    },
    {
      id: 'complementario-8',
      name: 'Rosa-Verde',
      primaryColor: '#EC4899',
      secondaryColor: '#22C55E',
    },
  ],
};

// Función helper para obtener todos los presets de una familia
export const getPresetsByFamily = (family) => {
  return COLOR_PRESETS[family] || [];
};

// Función helper para obtener todas las familias
export const getAllFamilies = () => {
  return Object.values(COLOR_FAMILIES);
};

// Función helper para obtener el nombre de la familia
export const getFamilyName = (family) => {
  const names = {
    [COLOR_FAMILIES.PASTEL]: 'Pastel',
    [COLOR_FAMILIES.VIBRANTES]: 'Vibrantes',
    [COLOR_FAMILIES.NEUTROS]: 'Neutros',
    [COLOR_FAMILIES.FRIOS]: 'Fríos',
    [COLOR_FAMILIES.CALIDOS]: 'Cálidos',
    [COLOR_FAMILIES.MONOCROMATICOS]: 'Monocromáticos',
    [COLOR_FAMILIES.ANALOGOS]: 'Análogos',
    [COLOR_FAMILIES.COMPLEMENTARIOS]: 'Complementarios',
  };
  return names[family] || family;
};

// Función helper para encontrar un preset por sus colores
export const findPresetByColors = (primaryColor, secondaryColor) => {
  for (const family of Object.values(COLOR_FAMILIES)) {
    const preset = COLOR_PRESETS[family].find(
      (p) => p.primaryColor.toLowerCase() === primaryColor?.toLowerCase() &&
        p.secondaryColor.toLowerCase() === secondaryColor?.toLowerCase()
    );
    if (preset) return preset;
  }
  return null;
};
