'use client';

import React, { useState, useEffect } from 'react';
// import { useQuery } from '@apollo/client'; // Temporalmente comentado
// import { GET_ALL_ROLES } from '../../graphql/queries/roles'; // Temporalmente comentado
import { PERMISSIONS_CONFIG, MOCK_PERMISSIONS } from '../../lib/mocks/permissions';
import styles from './PermissionsManager.module.css';

const PermissionsManager = () => {
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [searchTerm, setSearchTerm] = useState('');
    const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'list'
    const [rolesLoading, setRolesLoading] = useState(false);

    // Query para obtener todos los roles y sus permisos (mockeado)
    // const { data: rolesData, loading: rolesLoading } = useQuery(GET_ALL_ROLES); // Temporalmente comentado

    // Cargar datos mock al montar
    useEffect(() => {
        setRolesLoading(true);
        setTimeout(() => {
            setRolesLoading(false);
        }, 500);
    }, []);

    // Obtener todos los permisos del sistema (versión mock)
    const getAllPermissions = () => {
        return MOCK_PERMISSIONS;
    };

    // Calcular uso de cada permiso (versión mock)
    const getPermissionUsage = (permissionId) => {
        // Retornar datos mock predefinidos
        const mockPermission = MOCK_PERMISSIONS.find(p => p.id === permissionId);
        return mockPermission ? mockPermission.usage : { roles: 0, users: 0 };
    };

    // Filtrar permisos
    const getFilteredPermissions = () => {
        let permissions = getAllPermissions();

        // Filtrar por categoría
        if (selectedCategory !== 'all') {
            permissions = permissions.filter(perm => perm.category === selectedCategory);
        }

        // Filtrar por búsqueda
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            permissions = permissions.filter(perm =>
                perm.name.toLowerCase().includes(term) ||
                perm.description.toLowerCase().includes(term) ||
                perm.category.toLowerCase().includes(term)
            );
        }

        return permissions;
    };

    // Obtener categorías únicas
    const getCategories = () => {
        const permissions = getAllPermissions();
        const categories = [...new Set(permissions.map(perm => perm.category))];
        return ['all', ...categories];
    };

    const permissions = getFilteredPermissions();
    const categories = getCategories();

    if (rolesLoading) {
        return (
            <div className={styles.loadingContainer}>
                <div className={styles.loadingSpinner}></div>
                <span className={styles.loadingText}>Cargando permisos...</span>
            </div>
        );
    }

    return (
        <div className={styles.permissionsManager}>
            {/* Header con controles */}
            <div className={styles.permissionsHeader}>
                <div className={styles.headerLeft}>
                    <h3 className={styles.permissionsTitle}>Permisos del Sistema</h3>
                    <p className={styles.permissionsSubtitle}>
                        {permissions.length} permisos encontrados
                    </p>
                </div>

                <div className={styles.headerControls}>
                    {/* Búsqueda */}
                    <div className={styles.searchContainer}>
                        <input
                            type="text"
                            placeholder="Buscar permisos..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className={styles.searchInput}
                        />
                    </div>

                    {/* Filtro por categoría */}
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className={styles.categoryFilter}
                    >
                        {categories.map(category => (
                            <option key={category} value={category}>
                                {category === 'all' ? 'Todas las categorías' : category}
                            </option>
                        ))}
                    </select>

                    {/* Cambiar vista */}
                    <div className={styles.viewToggle}>
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`${styles.viewButton} ${viewMode === 'grid' ? styles.viewButtonActive : ''}`}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M3 3h7v7H3V3zm0 11h7v7H3v-7zm11-11h7v7h-7V3zm0 11h7v7h-7v-7z" />
                            </svg>
                        </button>
                        <button
                            onClick={() => setViewMode('list')}
                            className={`${styles.viewButton} ${viewMode === 'list' ? styles.viewButtonActive : ''}`}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>

            {/* Estadísticas */}
            <div className={styles.statsContainer}>
                <div className={styles.statCard}>
                    <div className={styles.statNumber}>{getAllPermissions().length}</div>
                    <div className={styles.statLabel}>Total de Permisos</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statNumber}>
                        {getAllPermissions().filter(p => p.type === 'screen').length}
                    </div>
                    <div className={styles.statLabel}>Pantallas</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statNumber}>
                        {getAllPermissions().filter(p => p.type === 'action').length}
                    </div>
                    <div className={styles.statLabel}>Acciones</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statNumber}>
                        {getAllPermissions().filter(p => p.usage.roles > 0).length}
                    </div>
                    <div className={styles.statLabel}>En Uso</div>
                </div>
            </div>

            {/* Lista de permisos */}
            <div className={viewMode === 'grid' ? styles.permissionsGrid : styles.permissionsList}>
                {permissions.map(permission => (
                    <div key={permission.id} className={styles.permissionCard}>
                        <div className={styles.permissionHeader}>
                            <div className={styles.permissionType}>
                                <span className={`${styles.typeBadge} ${styles[`type${permission.type}`]}`}>
                                    {permission.type === 'screen' ? 'Pantalla' : 'Acción'}
                                </span>
                            </div>
                            <div className={styles.permissionCategory}>
                                {permission.category}
                            </div>
                        </div>

                        <div className={styles.permissionContent}>
                            <h4 className={styles.permissionName}>{permission.name}</h4>
                            <p className={styles.permissionDescription}>{permission.description}</p>
                            <div className={styles.permissionId}>
                                <code>{permission.id}</code>
                            </div>
                        </div>

                        <div className={styles.permissionUsage}>
                            <div className={styles.usageItem}>
                                <span className={styles.usageLabel}>Roles:</span>
                                <span className={styles.usageValue}>{permission.usage.roles}</span>
                            </div>
                            <div className={styles.usageItem}>
                                <span className={styles.usageLabel}>Usuarios:</span>
                                <span className={styles.usageValue}>{permission.usage.users}</span>
                            </div>
                        </div>

                        <div className={styles.permissionActions}>
                            {permission.usage.roles === 0 && (
                                <button className={`${styles.actionButton} ${styles.actionButtonWarning}`}>
                                    Sin Uso
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* Mensaje si no hay permisos */}
            {permissions.length === 0 && (
                <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                        </svg>
                    </div>
                    <h3 className={styles.emptyTitle}>No se encontraron permisos</h3>
                    <p className={styles.emptyDescription}>
                        Intenta ajustar los filtros de búsqueda o categoría.
                    </p>
                </div>
            )}
        </div>
    );
};

export default PermissionsManager;

/*
INTEGRACIÓN FUTURA CON GRAPHQL:
- Descomentar la importación de @apollo/client y GET_ALL_ROLES
- Restaurar la lógica original de getAllPermissions y getPermissionUsage
- Reemplazar MOCK_PERMISSIONS con datos reales de la API
*/ 