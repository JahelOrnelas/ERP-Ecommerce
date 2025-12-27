'use client';

import React, { useState, useEffect } from 'react';
// import { useMutation, useQuery } from '@apollo/client'; // Temporalmente comentado
// import { useUser } from '../../contexts/UserContext'; // Temporalmente comentado
// import { usePermissions } from '../../hooks/usePermissions'; // Temporalmente comentado
// import { UPSERT_ROL, DELETE_ROL } from '../../graphql/mutations/roles'; // Temporalmente comentado
// import { GET_ALL_ROLES } from '../../graphql/queries/roles'; // Temporalmente comentado
import { PERMISSIONS_CONFIG, MOCK_ROLES } from '../../lib/mocks/permissions';
import { useMockUser, useMockPermissions } from '../../hooks/useMockAuth';
import { v4 as uuidv4 } from 'uuid';
import styles from './RoleManager.module.css';

const RoleManager = () => {
    const { eurekaUser } = useMockUser();
    const { isFirstUser } = useMockPermissions();
    const [roles, setRoles] = useState([]);
    const [selectedRole, setSelectedRole] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({
        nombre: '',
        permissions: new Set()
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [rolesLoading, setRolesLoading] = useState(false);

    // Queries y Mutations (mockeados)
    // const { data: rolesData, loading: rolesLoading, refetch: refetchRoles } = useQuery(GET_ALL_ROLES); // Temporalmente comentado
    // const [upsertRole] = useMutation(UPSERT_ROL); // Temporalmente comentado
    // const [deleteRole] = useMutation(DELETE_ROL); // Temporalmente comentado

    // Cargar roles mockeados
    useEffect(() => {
        setRolesLoading(true);
        // Simular carga de datos
        setTimeout(() => {
            setRoles(MOCK_ROLES);
            setRolesLoading(false);
        }, 500);
    }, []);

    // Generar id_temporal para nuevo rol
    const generateTemporalId = () => {
        return `temp_${uuidv4()}`;
    };

    // Mapear permisos de la configuración a formato de API
    const mapPermissionToApi = (permissionId, existingPermission = null) => {
        const permission = PERMISSIONS_CONFIG.actions[permissionId] || PERMISSIONS_CONFIG.screens[permissionId];
        if (!permission) return null;

        // Si es una pantalla
        if (PERMISSIONS_CONFIG.screens[permissionId]) {
            return {
                id_temporal: existingPermission?.id_temporal || generateTemporalId(),
                nombre: permission.label,
                pantalla: permissionId,
                funcion: null,
                crud: null,
                autorizar: existingPermission?.autorizar || 'negado' // Usar valor existente o 'negado' por defecto
            };
        }

        // Si es una acción
        const [screen, action] = permissionId.split('.');
        return {
            id_temporal: existingPermission?.id_temporal || generateTemporalId(),
            nombre: permission.label,
            pantalla: screen,
            funcion: action,
            crud: null,
            autorizar: existingPermission?.autorizar || 'negado' // Usar valor existente o 'negado' por defecto
        };
    };

    // Mapear permisos de la API a formato de configuración
    const mapApiPermissionToConfig = (apiPermission) => {
        const { pantalla, funcion, crud } = apiPermission;

        if (pantalla && !funcion) {
            return pantalla; // Es una pantalla
        }

        if (pantalla && funcion) {
            return `${pantalla}.${funcion}`;
        }

        if (pantalla && crud && !funcion) {
            const crudMap = { 'C': 'create', 'R': 'view', 'U': 'edit', 'D': 'delete' };
            return `${pantalla}.${crudMap[crud]}`;
        }

        return null;
    };

    // Inicializar formulario para nuevo rol
    const handleNewRole = () => {
        setSelectedRole(null);
        setIsEditing(true);
        setFormData({
            nombre: '',
            permissions: new Set()
        });
        setError(null);
    };

    // Inicializar formulario para editar rol
    const handleEditRole = (role) => {
        setSelectedRole(role);
        setIsEditing(true);

        // Convertir permisos de la API a formato de configuración
        const permissions = new Set();
        role.cr_roles?.forEach(apiPermission => {
            // Solo cargar permisos que estén autorizados
            if (apiPermission.autorizar === 'autorizado') {
                const permissionKey = mapApiPermissionToConfig(apiPermission);
                if (permissionKey) {
                    permissions.add(permissionKey);
                }
            }
        });

        setFormData({
            nombre: role.nombre,
            permissions: permissions
        });
        setError(null);
    };

    // Guardar rol (versión mock)
    const handleSaveRole = async () => {
        if (!formData.nombre.trim()) {
            setError('El nombre del rol es requerido');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            // Simular guardado
            await new Promise(resolve => setTimeout(resolve, 1000));

            // Crear nuevo rol o actualizar existente
            const newRole = {
                id: selectedRole ? selectedRole.id : Date.now(),
                id_temporal: selectedRole ? selectedRole.id_temporal : generateTemporalId(),
                nombre: formData.nombre.trim(),
                cr_roles: []
            };

            // Crear permisos basados en la selección
            const allScreens = Object.keys(PERMISSIONS_CONFIG.screens);
            const allActions = Object.keys(PERMISSIONS_CONFIG.actions);

            allScreens.forEach(screenId => {
                newRole.cr_roles.push({
                    id: Date.now() + Math.random(),
                    pantalla: screenId,
                    funcion: null,
                    autorizar: formData.permissions.has(screenId) ? 'autorizado' : 'negado',
                    id_temporal: generateTemporalId()
                });
            });

            allActions.forEach(actionId => {
                const [screen, action] = actionId.split('.');
                newRole.cr_roles.push({
                    id: Date.now() + Math.random(),
                    pantalla: screen,
                    funcion: action,
                    autorizar: formData.permissions.has(actionId) ? 'autorizado' : 'negado',
                    id_temporal: generateTemporalId()
                });
            });

            // Actualizar la lista de roles
            if (selectedRole) {
                setRoles(prev => prev.map(role =>
                    role.id === selectedRole.id ? newRole : role
                ));
            } else {
                setRoles(prev => [...prev, newRole]);
            }

            setIsEditing(false);
            setSelectedRole(null);
            setFormData({ nombre: '', permissions: new Set() });

        } catch (err) {
            console.error('Error saving role', err);
            setError(`Error al guardar el rol: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    // Eliminar rol (versión mock)
    const handleDeleteRole = async (roleId) => {
        if (!window.confirm('¿Estás seguro de que quieres eliminar este rol?')) {
            return;
        }

        setLoading(true);
        setError(null);

        try {
            // Simular eliminación
            await new Promise(resolve => setTimeout(resolve, 500));

            setRoles(prev => prev.filter(role => role.id !== roleId));
        } catch (err) {
            setError(`Error al eliminar el rol: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    // Cancelar edición
    const handleCancel = () => {
        setIsEditing(false);
        setSelectedRole(null);
        setFormData({ nombre: '', permissions: new Set() });
        setError(null);
    };

    // Toggle permiso
    const togglePermission = (permissionId) => {
        const newPermissions = new Set(formData.permissions);
        if (newPermissions.has(permissionId)) {
            newPermissions.delete(permissionId);
        } else {
            newPermissions.add(permissionId);
        }
        setFormData({ ...formData, permissions: newPermissions });
    };

    // Toggle todos los permisos de una pantalla
    const toggleScreenPermissions = (screenId) => {
        const screenPermissions = Object.values(PERMISSIONS_CONFIG.actions)
            .filter(action => action.screen === screenId)
            .map(action => action.id);

        const newPermissions = new Set(formData.permissions);
        const allScreenPermissionsSelected = screenPermissions.every(perm => newPermissions.has(perm));

        if (allScreenPermissionsSelected) {
            // Remover todos los permisos de la pantalla
            screenPermissions.forEach(perm => newPermissions.delete(perm));
        } else {
            // Agregar todos los permisos de la pantalla
            screenPermissions.forEach(perm => newPermissions.add(perm));
        }

        setFormData({ ...formData, permissions: newPermissions });
    };

    // Función para crear rol administrador completo (versión mock)
    const createAdminRole = async () => {
        setLoading(true);
        setError(null);

        try {
            // Simular creación
            await new Promise(resolve => setTimeout(resolve, 1000));

            const allScreens = Object.keys(PERMISSIONS_CONFIG.screens);
            const allActions = Object.keys(PERMISSIONS_CONFIG.actions);

            const apiPermissions = [];

            allScreens.forEach(screenId => {
                apiPermissions.push({
                    id: Date.now() + Math.random(),
                    pantalla: screenId,
                    funcion: null,
                    autorizar: 'autorizado',
                    id_temporal: generateTemporalId()
                });
            });

            allActions.forEach(actionId => {
                const [screen, action] = actionId.split('.');
                apiPermissions.push({
                    id: Date.now() + Math.random(),
                    pantalla: screen,
                    funcion: action,
                    autorizar: 'autorizado',
                    id_temporal: generateTemporalId()
                });
            });

            const newRole = {
                id: Date.now(),
                id_temporal: generateTemporalId(),
                nombre: 'Administrador Completo',
                cr_roles: apiPermissions
            };

            setRoles(prev => [...prev, newRole]);
            alert('Rol Administrador Completo creado exitosamente');
        } catch (err) {
            setError(`Error al crear rol administrador: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    if (rolesLoading) {
        return (
            <div className={styles.loadingContainer}>
                <div className={styles.loadingSpinner}></div>
                <span className={styles.loadingText}>Cargando roles...</span>
            </div>
        );
    }

    return (
        <div className={styles.roleManagerContainer}>
            {/* Header */}
            <div className={styles.roleManagerHeader}>
                <h3 className={styles.roleManagerTitle}>
                    {isEditing ? (selectedRole ? 'Editar Rol' : 'Nuevo Rol') : 'Gestión de Roles'}
                </h3>
                {!isEditing && (
                    <div className={styles.roleManagerActions}>
                        {/* <button
                            onClick={createAdminRole}
                            disabled={loading}
                            className={`${styles.btn} ${styles.btnSuccess}`}
                        >
                            {loading ? 'Creando...' : 'Crear Admin Completo'}
                        </button> */}
                        <button
                            onClick={handleNewRole}
                            className={`${styles.btn} ${styles.btnPrimary}`}
                        >
                            Nuevo Rol
                        </button>
                    </div>
                )}
            </div>



            {/* Mensaje especial para usuario ID 1 */}
            {isFirstUser && roles.length === 0 && !isEditing && (
                <div className={styles.adminMessage}>
                    <div className={styles.adminMessageContent}>
                        <div className={styles.adminMessageIcon}>
                            <svg viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className={styles.adminMessageText}>
                            <h3 className={styles.adminMessageTitle}>
                                Usuario Administrador (ID: {eurekaUser?.id})
                            </h3>
                            <div className={styles.adminMessageDescription}>
                                <p>
                                    Como primer usuario del sistema, tienes acceso completo a todas las funcionalidades.
                                    Puedes crear roles para otros usuarios desde aquí.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className={styles.errorMessage}>
                    <p className={styles.errorMessageText}>{error}</p>
                </div>
            )}

            {isEditing ? (
                /* Formulario de Edición */
                <div className={styles.formContainer}>
                    <div>
                        {/* Nombre del Rol */}
                        <div className={styles.formGroup}>
                            <label className={styles.formLabel}>
                                Nombre del Rol
                            </label>
                            <input
                                type="text"
                                value={formData.nombre}
                                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                                className={styles.formInput}
                                placeholder="Ej: Administrador, Organizador, etc."
                            />
                        </div>

                        {/* Permisos */}
                        <div className={styles.permissionsSection}>
                            <label className={styles.permissionsSectionTitle}>
                                Configuración de Permisos
                            </label>

                            {/* Sección de Pantallas */}
                            <div className={styles.screensSection}>
                                <h4 className={styles.sectionSubtitle}>Pantallas de la Plataforma</h4>
                                <p className={styles.sectionDescription}>
                                    Selecciona las secciones que el usuario podrá ver en la plataforma:
                                </p>
                                <div className={styles.screensGrid}>
                                    {Object.values(PERMISSIONS_CONFIG.screens).map(screen => (
                                        <label key={screen.id} className={styles.permissionCheckbox}>
                                            <input
                                                type="checkbox"
                                                checked={formData.permissions.has(screen.id)}
                                                onChange={() => togglePermission(screen.id)}
                                            />
                                            <span>{screen.label}</span>
                                            <small className={styles.permissionDescription}>
                                                {screen.description}
                                            </small>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {/* Sección de Acciones */}
                            <div className={styles.actionsSection}>
                                <h4 className={styles.sectionSubtitle}>Acciones y Funcionalidades</h4>
                                <p className={styles.sectionDescription}>
                                    Selecciona las acciones específicas que el usuario podrá realizar:
                                </p>
                                <div className={styles.permissionsGrid}>
                                    {Object.values(PERMISSIONS_CONFIG.screens).map(screen => (
                                        <div key={screen.id} className={styles.permissionScreen}>
                                            <div className={styles.permissionScreenHeader}>
                                                <h5 className={styles.permissionScreenTitle}>{screen.label}</h5>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleScreenPermissions(screen.id)}
                                                    className={styles.permissionScreenToggle}
                                                >
                                                    {Object.values(PERMISSIONS_CONFIG.actions)
                                                        .filter(action => action.screen === screen.id)
                                                        .every(action => formData.permissions.has(action.id))
                                                        ? 'Desmarcar todo'
                                                        : 'Marcar todo'
                                                    }
                                                </button>
                                            </div>

                                            <div>
                                                {Object.values(PERMISSIONS_CONFIG.actions)
                                                    .filter(action => action.screen === screen.id)
                                                    .map(action => (
                                                        <label key={action.id} className={styles.permissionCheckbox}>
                                                            <input
                                                                type="checkbox"
                                                                checked={formData.permissions.has(action.id)}
                                                                onChange={() => togglePermission(action.id)}
                                                            />
                                                            <span>{action.label}</span>
                                                            <small className={styles.permissionDescription}>
                                                                {action.description}
                                                            </small>
                                                        </label>
                                                    ))
                                                }
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Botones de Acción */}
                        <div className={styles.formActions}>
                            <button
                                onClick={handleCancel}
                                className={`${styles.btn} ${styles.btnSecondary}`}
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleSaveRole}
                                disabled={loading}
                                className={`${styles.btn} ${styles.btnPrimary}`}
                            >
                                {loading ? 'Guardando...' : 'Guardar Rol'}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                /* Lista de Roles */
                <div className={styles.rolesList}>
                    <div className={styles.rolesListHeader}>
                        <h4 className={styles.rolesListTitle}>Roles Existentes</h4>
                    </div>

                    <div>
                        {roles.length === 0 ? (
                            <div className={styles.rolesListEmpty}>
                                No hay roles creados. Crea el primer rol para comenzar.
                            </div>
                        ) : (
                            roles.map(role => (
                                <div key={role.id} className={styles.roleItem}>
                                    <div className={styles.roleItemHeader}>
                                        <div className={styles.roleItemInfo}>
                                            <h5 className={styles.roleItemName}>{role.nombre}</h5>
                                            <p className={styles.roleItemMeta}>
                                                {role.cr_roles?.length || 0} permisos asignados
                                            </p>
                                        </div>
                                        <div className={styles.roleItemActions}>
                                            <button
                                                onClick={() => handleEditRole(role)}
                                                className={`${styles.btn} ${styles.btnDanger}`}
                                            >
                                                Editar
                                            </button>
                                            <button
                                                onClick={() => handleDeleteRole(role.id)}
                                                className={`${styles.btn} ${styles.btnDanger}`}
                                            >
                                                Eliminar
                                            </button>
                                        </div>
                                    </div>

                                    {/* Lista de permisos del rol */}
                                    {role.cr_roles && role.cr_roles.length > 0 && (
                                        <div className={styles.rolePermissions}>
                                            <p className={styles.rolePermissionsTitle}>Permisos:</p>
                                            <div className={styles.rolePermissionsList}>
                                                {role.cr_roles.map(perm => (
                                                    <span
                                                        key={perm.id}
                                                        className={styles.rolePermissionTag}
                                                    >
                                                        {perm.pantalla} {perm.funcion && `- ${perm.funcion}`}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default RoleManager;

/*
INTEGRACIÓN FUTURA CON GRAPHQL:
- Descomentar las importaciones de @apollo/client
- Restaurar los hooks useUser y usePermissions originales
- Descomentar las queries GET_ALL_ROLES y mutations UPSERT_ROL, DELETE_ROL
- Reemplazar la lógica mock con las llamadas reales a la API
- Restaurar la lógica original de handleSaveRole, handleDeleteRole y createAdminRole
*/ 