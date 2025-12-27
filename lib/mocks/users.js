// Datos mock para usuarios
export const MOCK_USERS = [
  {
    id: 1,
    nombre: 'Admin Principal',
    correo: 'admin@empresa.com',
    cr_rol_usuarios: [
      {
        id: 1,
        cr_rol: {
          id: 1,
          nombre: 'Administrador Completo'
        }
      }
    ]
  },
  {
    id: 2,
    nombre: 'María García',
    correo: 'maria.garcia@empresa.com',
    cr_rol_usuarios: [
      {
        id: 2,
        cr_rol: {
          id: 2,
          nombre: 'Editor'
        }
      }
    ]
  },
  {
    id: 3,
    nombre: 'Juan Pérez',
    correo: 'juan.perez@empresa.com',
    cr_rol_usuarios: [
      {
        id: 3,
        cr_rol: {
          id: 2,
          nombre: 'Editor'
        }
      }
    ]
  },
  {
    id: 4,
    nombre: 'Ana López',
    correo: 'ana.lopez@empresa.com',
    cr_rol_usuarios: [
      {
        id: 4,
        cr_rol: {
          id: 3,
          nombre: 'Visualizador'
        }
      }
    ]
  },
  {
    id: 5,
    nombre: 'Carlos Rodríguez',
    correo: 'carlos.rodriguez@empresa.com',
    cr_rol_usuarios: [
      {
        id: 5,
        cr_rol: {
          id: 3,
          nombre: 'Visualizador'
        }
      }
    ]
  },
  {
    id: 6,
    nombre: 'Laura Martínez',
    correo: 'laura.martinez@empresa.com',
    cr_rol_usuarios: [
      {
        id: 6,
        cr_rol: {
          id: 2,
          nombre: 'Editor'
        }
      }
    ]
  },
  {
    id: 7,
    nombre: 'Pedro Sánchez',
    correo: 'pedro.sanchez@empresa.com',
    cr_rol_usuarios: [
      {
        id: 7,
        cr_rol: {
          id: 3,
          nombre: 'Visualizador'
        }
      }
    ]
  },
  {
    id: 8,
    nombre: 'Carmen Díaz',
    correo: 'carmen.diaz@empresa.com',
    cr_rol_usuarios: [
      {
        id: 8,
        cr_rol: {
          id: 2,
          nombre: 'Editor'
        }
      }
    ]
  },
  {
    id: 9,
    nombre: 'Miguel Torres',
    correo: 'miguel.torres@empresa.com',
    cr_rol_usuarios: [
      {
        id: 9,
        cr_rol: {
          id: 3,
          nombre: 'Visualizador'
        }
      }
    ]
  },
  {
    id: 10,
    nombre: 'Isabel Ruiz',
    correo: 'isabel.ruiz@empresa.com',
    cr_rol_usuarios: [
      {
        id: 10,
        cr_rol: {
          id: 2,
          nombre: 'Editor'
        }
      }
    ]
  },
  {
    id: 11,
    nombre: 'Francisco Moreno',
    correo: 'francisco.moreno@empresa.com',
    cr_rol_usuarios: [
      {
        id: 11,
        cr_rol: {
          id: 3,
          nombre: 'Visualizador'
        }
      }
    ]
  },
  {
    id: 12,
    nombre: 'Elena Jiménez',
    correo: 'elena.jimenez@empresa.com',
    cr_rol_usuarios: [
      {
        id: 12,
        cr_rol: {
          id: 2,
          nombre: 'Editor'
        }
      }
    ]
  },
  {
    id: 13,
    nombre: 'Roberto Herrera',
    correo: 'roberto.herrera@empresa.com',
    cr_rol_usuarios: [
      {
        id: 13,
        cr_rol: {
          id: 3,
          nombre: 'Visualizador'
        }
      }
    ]
  },
  {
    id: 14,
    nombre: 'Sofía Vargas',
    correo: 'sofia.vargas@empresa.com',
    cr_rol_usuarios: [
      {
        id: 14,
        cr_rol: {
          id: 2,
          nombre: 'Editor'
        }
      }
    ]
  },
  {
    id: 15,
    nombre: 'David Castro',
    correo: 'david.castro@empresa.com',
    cr_rol_usuarios: [
      {
        id: 15,
        cr_rol: {
          id: 3,
          nombre: 'Visualizador'
        }
      }
    ]
  }
];

export const MOCK_ROLES_FOR_USERS = [
  { id: 1, nombre: 'Administrador Completo' },
  { id: 2, nombre: 'Editor' },
  { id: 3, nombre: 'Visualizador' }
];
