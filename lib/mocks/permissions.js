// Datos mock para permisos y roles
export const PERMISSIONS_CONFIG = {
  screens: {
    'users': {
      id: 'users',
      label: 'Gestión de Usuarios',
      description: 'Administrar usuarios del sistema',
      icon: '👥'
    },
    'roles': {
      id: 'roles',
      label: 'Gestión de Roles',
      description: 'Crear y administrar roles de usuario',
      icon: '🎭'
    },
    'permissions': {
      id: 'permissions',
      label: 'Permisos del Sistema',
      description: 'Visualizar permisos disponibles',
      icon: '🔐'
    },
    'dashboard': {
      id: 'dashboard',
      label: 'Panel Principal',
      description: 'Vista general del sistema',
      icon: '📊'
    }
  },
  actions: {
    'users.create': {
      id: 'users.create',
      label: 'Crear Usuario',
      description: 'Crear nuevos usuarios en el sistema',
      screen: 'users'
    },
    'users.edit': {
      id: 'users.edit',
      label: 'Editar Usuario',
      description: 'Modificar información de usuarios',
      screen: 'users'
    },
    'users.view': {
      id: 'users.view',
      label: 'Ver Usuarios',
      description: 'Visualizar lista de usuarios',
      screen: 'users'
    },
    'users.delete': {
      id: 'users.delete',
      label: 'Eliminar Usuario',
      description: 'Eliminar usuarios del sistema',
      screen: 'users'
    },
    'roles.create': {
      id: 'roles.create',
      label: 'Crear Rol',
      description: 'Crear nuevos roles',
      screen: 'roles'
    },
    'roles.edit': {
      id: 'roles.edit',
      label: 'Editar Rol',
      description: 'Modificar roles existentes',
      screen: 'roles'
    },
    'roles.view': {
      id: 'roles.view',
      label: 'Ver Roles',
      description: 'Visualizar lista de roles',
      screen: 'roles'
    },
    'roles.delete': {
      id: 'roles.delete',
      label: 'Eliminar Rol',
      description: 'Eliminar roles del sistema',
      screen: 'roles'
    }
  }
};

export const MOCK_ROLES = [
  {
    id: 1,
    id_temporal: 'role_1',
    nombre: 'Administrador Completo',
    cr_roles: [
      { id: 1, pantalla: 'users', funcion: null, autorizar: 'autorizado', id_temporal: 'perm_1' },
      { id: 2, pantalla: 'users', funcion: 'create', autorizar: 'autorizado', id_temporal: 'perm_2' },
      { id: 3, pantalla: 'users', funcion: 'edit', autorizar: 'autorizado', id_temporal: 'perm_3' },
      { id: 4, pantalla: 'users', funcion: 'view', autorizar: 'autorizado', id_temporal: 'perm_4' },
      { id: 5, pantalla: 'users', funcion: 'delete', autorizar: 'autorizado', id_temporal: 'perm_5' },
      { id: 6, pantalla: 'roles', funcion: null, autorizar: 'autorizado', id_temporal: 'perm_6' },
      { id: 7, pantalla: 'roles', funcion: 'create', autorizar: 'autorizado', id_temporal: 'perm_7' },
      { id: 8, pantalla: 'roles', funcion: 'edit', autorizar: 'autorizado', id_temporal: 'perm_8' },
      { id: 9, pantalla: 'roles', funcion: 'view', autorizar: 'autorizado', id_temporal: 'perm_9' },
      { id: 10, pantalla: 'roles', funcion: 'delete', autorizar: 'autorizado', id_temporal: 'perm_10' },
      { id: 11, pantalla: 'permissions', funcion: null, autorizar: 'autorizado', id_temporal: 'perm_11' },
      { id: 12, pantalla: 'dashboard', funcion: null, autorizar: 'autorizado', id_temporal: 'perm_12' }
    ]
  },
  {
    id: 2,
    id_temporal: 'role_2',
    nombre: 'Editor',
    cr_roles: [
      { id: 13, pantalla: 'users', funcion: null, autorizar: 'autorizado', id_temporal: 'perm_13' },
      { id: 14, pantalla: 'users', funcion: 'view', autorizar: 'autorizado', id_temporal: 'perm_14' },
      { id: 15, pantalla: 'users', funcion: 'edit', autorizar: 'autorizado', id_temporal: 'perm_15' },
      { id: 16, pantalla: 'dashboard', funcion: null, autorizar: 'autorizado', id_temporal: 'perm_16' }
    ]
  },
  {
    id: 3,
    id_temporal: 'role_3',
    nombre: 'Visualizador',
    cr_roles: [
      { id: 17, pantalla: 'users', funcion: null, autorizar: 'autorizado', id_temporal: 'perm_17' },
      { id: 18, pantalla: 'users', funcion: 'view', autorizar: 'autorizado', id_temporal: 'perm_18' },
      { id: 19, pantalla: 'dashboard', funcion: null, autorizar: 'autorizado', id_temporal: 'perm_19' }
    ]
  }
];

export const MOCK_PERMISSIONS = [
  // Pantallas
  {
    id: 'users',
    name: 'Gestión de Usuarios',
    description: 'Administrar usuarios del sistema',
    type: 'screen',
    category: 'Pantallas',
    usage: { roles: 3, users: 15 }
  },
  {
    id: 'roles',
    name: 'Gestión de Roles',
    description: 'Crear y administrar roles de usuario',
    type: 'screen',
    category: 'Pantallas',
    usage: { roles: 1, users: 3 }
  },
  {
    id: 'permissions',
    name: 'Permisos del Sistema',
    description: 'Visualizar permisos disponibles',
    type: 'screen',
    category: 'Pantallas',
    usage: { roles: 1, users: 1 }
  },
  {
    id: 'dashboard',
    name: 'Panel Principal',
    description: 'Vista general del sistema',
    type: 'screen',
    category: 'Pantallas',
    usage: { roles: 3, users: 15 }
  },
  // Acciones
  {
    id: 'users.create',
    name: 'Crear Usuario',
    description: 'Crear nuevos usuarios en el sistema',
    type: 'action',
    category: 'users',
    usage: { roles: 1, users: 3 }
  },
  {
    id: 'users.edit',
    name: 'Editar Usuario',
    description: 'Modificar información de usuarios',
    type: 'action',
    category: 'users',
    usage: { roles: 2, users: 8 }
  },
  {
    id: 'users.view',
    name: 'Ver Usuarios',
    description: 'Visualizar lista de usuarios',
    type: 'action',
    category: 'users',
    usage: { roles: 3, users: 15 }
  },
  {
    id: 'users.delete',
    name: 'Eliminar Usuario',
    description: 'Eliminar usuarios del sistema',
    type: 'action',
    category: 'users',
    usage: { roles: 1, users: 3 }
  },
  {
    id: 'roles.create',
    name: 'Crear Rol',
    description: 'Crear nuevos roles',
    type: 'action',
    category: 'roles',
    usage: { roles: 1, users: 3 }
  },
  {
    id: 'roles.edit',
    name: 'Editar Rol',
    description: 'Modificar roles existentes',
    type: 'action',
    category: 'roles',
    usage: { roles: 1, users: 3 }
  },
  {
    id: 'roles.view',
    name: 'Ver Roles',
    description: 'Visualizar lista de roles',
    type: 'action',
    category: 'roles',
    usage: { roles: 1, users: 3 }
  },
  {
    id: 'roles.delete',
    name: 'Eliminar Rol',
    description: 'Eliminar roles del sistema',
    type: 'action',
    category: 'roles',
    usage: { roles: 1, users: 3 }
  }
];
