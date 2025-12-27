'use client';

import React, { useState, useEffect } from 'react';
// import { useQuery, useMutation } from '@apollo/client'; // Temporalmente comentado
// import { GET_ALL_USERS } from '../../graphql/queries/users'; // Temporalmente comentado
// import { ASSIGN_ROLE_TO_USER, REMOVE_ROLE_FROM_USER } from '../../graphql/mutations/roles'; // Temporalmente comentado
// import { GET_ALL_ROLES } from '../../graphql/queries/roles'; // Temporalmente comentado
import { MOCK_USERS, MOCK_ROLES_FOR_USERS } from '../../lib/mocks/users';
import { v4 as uuidv4 } from 'uuid';
import styles from './UsersManager.module.css';

const UsersManager = () => {
    const [selectedUser, setSelectedUser] = useState(null);
    const [selectedRole, setSelectedRole] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [filterRole, setFilterRole] = useState('all');
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [users, setUsers] = useState([]);
    const [usersLoading, setUsersLoading] = useState(false);

    // Queries (mockeados)
    // const { data: usersData, loading: usersLoading, refetch: refetchUsers } = useQuery(GET_ALL_USERS); // Temporalmente comentado
    // const { data: rolesData, loading: rolesLoading } = useQuery(GET_ALL_ROLES); // Temporalmente comentado

    // Mutations (mockeados)
    // const [assignRole] = useMutation(ASSIGN_ROLE_TO_USER); // Temporalmente comentado
    // const [removeRole] = useMutation(REMOVE_ROLE_FROM_USER); // Temporalmente comentado

    const roles = MOCK_ROLES_FOR_USERS;
    const rolesLoading = false;

    // Cargar datos mock al montar
    useEffect(() => {
        setUsersLoading(true);
        setTimeout(() => {
            setUsers(MOCK_USERS);
            setUsersLoading(false);
        }, 500);
    }, []);

    // Generar id_temporal
    const generateTemporalId = () => {
        return `temp_${uuidv4()}`;
    };

    // Asignar rol a usuario (versión mock)
    const handleAssignRole = async () => {
        if (!selectedUser || !selectedRole) return;

        try {
            // Simular asignación
            await new Promise(resolve => setTimeout(resolve, 500));

            const newUserRole = {
                id: Date.now(),
                cr_rol: roles.find(r => r.id === parseInt(selectedRole))
            };

            setUsers(prev => prev.map(user =>
                user.id === selectedUser.id
                    ? { ...user, cr_rol_usuarios: [...(user.cr_rol_usuarios || []), newUserRole] }
                    : user
            ));

            setShowAssignModal(false);
            setSelectedUser(null);
            setSelectedRole('');
        } catch (error) {
            console.error('Error al asignar rol:', error);
        }
    };

    // Remover rol de usuario (versión mock)
    const handleRemoveRole = async (userRoleId) => {
        if (!window.confirm('¿Estás seguro de que quieres remover este rol del usuario?')) {
            return;
        }

        try {
            // Simular remoción
            await new Promise(resolve => setTimeout(resolve, 500));

            setUsers(prev => prev.map(user => ({
                ...user,
                cr_rol_usuarios: user.cr_rol_usuarios?.filter(ur => ur.id !== userRoleId) || []
            })));
        } catch (error) {
            console.error('Error al remover rol:', error);
        }
    };

    // Filtrar usuarios (versión mock)
    const getFilteredUsers = () => {
        let filteredUsers = users;

        // Filtrar por búsqueda
        if (searchTerm) {
            const term = searchTerm.toLowerCase();
            filteredUsers = filteredUsers.filter(user =>
                user.nombre?.toLowerCase().includes(term) ||
                user.correo?.toLowerCase().includes(term)
            );
        }

        // Filtrar por rol
        if (filterRole !== 'all') {
            filteredUsers = filteredUsers.filter(user =>
                user.cr_rol_usuarios?.some(userRole => userRole.cr_rol?.id === parseInt(filterRole))
            );
        }

        return filteredUsers;
    };

    const filteredUsers = getFilteredUsers();

    if (usersLoading || rolesLoading) {
        return (
            <div className={styles.loadingContainer}>
                <div className={styles.loadingSpinner}></div>
                <span className={styles.loadingText}>Cargando usuarios...</span>
            </div>
        );
    }

    return (
        <div className={styles.usersManager}>
            {/* Header con controles */}
            <div className={styles.usersHeader}>
                <div className={styles.headerLeft}>
                    <h3 className={styles.usersTitle}>Gestión de Usuarios</h3>
                    <p className={styles.usersSubtitle}>
                        {filteredUsers.length} usuarios encontrados
                    </p>
                </div>

                <div className={styles.headerControls}>
                    {/* Búsqueda */}
                    <div className={styles.searchContainer}>
                        <input
                            type="text"
                            placeholder="Buscar usuarios..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className={styles.searchInput}
                        />
                    </div>

                    {/* Filtro por rol */}
                    <select
                        value={filterRole}
                        onChange={(e) => setFilterRole(e.target.value)}
                        className={styles.roleFilter}
                    >
                        <option value="all">Todos los roles</option>
                        {roles.map(role => (
                            <option key={role.id} value={role.id}>
                                {role.nombre}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Estadísticas */}
            <div className={styles.statsContainer}>
                <div className={styles.statCard}>
                    <div className={styles.statNumber}>{users.length}</div>
                    <div className={styles.statLabel}>Total de Usuarios</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statNumber}>
                        {users.filter(user => user.cr_rol_usuarios?.length > 0).length}
                    </div>
                    <div className={styles.statLabel}>Con Roles</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statNumber}>
                        {users.filter(user => !user.cr_rol_usuarios || user.cr_rol_usuarios.length === 0).length}
                    </div>
                    <div className={styles.statLabel}>Sin Roles</div>
                </div>
                <div className={styles.statCard}>
                    <div className={styles.statNumber}>{roles.length}</div>
                    <div className={styles.statLabel}>Roles Disponibles</div>
                </div>
            </div>

            {/* Lista de usuarios */}
            <div className={styles.usersList}>
                {filteredUsers.length === 0 ? (
                    <div className={styles.emptyState}>
                        <div className={styles.emptyIcon}>
                            <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                            </svg>
                        </div>
                        <h3 className={styles.emptyTitle}>No se encontraron usuarios</h3>
                        <p className={styles.emptyDescription}>
                            Intenta ajustar los filtros de búsqueda o rol.
                        </p>
                    </div>
                ) : (
                    filteredUsers.map(user => (
                        <div key={user.id} className={styles.userCard}>
                            <div className={styles.userHeader}>
                                <div className={styles.userInfo}>
                                    <div className={styles.userAvatar}>
                                        {user.nombre?.charAt(0)?.toUpperCase() || 'U'}
                                    </div>
                                    <div className={styles.userDetails}>
                                        <h4 className={styles.userName}>{user.nombre || 'Sin nombre'}</h4>
                                        <p className={styles.userEmail}>{user.correo || 'Sin email'}</p>
                                        <p className={styles.userId}>ID: {user.id}</p>
                                    </div>
                                </div>
                                <div className={styles.userActions}>
                                    <button
                                        onClick={() => {
                                            setSelectedUser(user);
                                            setShowAssignModal(true);
                                        }}
                                        className={`${styles.actionButton} ${styles.actionButtonPrimary}`}
                                    >
                                        Asignar Rol
                                    </button>
                                </div>
                            </div>

                            {/* Roles del usuario */}
                            <div className={styles.userRoles}>
                                <h5 className={styles.rolesTitle}>Roles Asignados:</h5>
                                {user.cr_rol_usuarios && user.cr_rol_usuarios.length > 0 ? (
                                    <div className={styles.rolesList}>
                                        {user.cr_rol_usuarios.map(userRole => (
                                            <div key={userRole.id} className={styles.roleItem}>
                                                <span className={styles.roleName}>{userRole.cr_rol?.nombre || 'Rol sin nombre'}</span>
                                                <button
                                                    onClick={() => handleRemoveRole(userRole.id)}
                                                    className={`${styles.actionButton} ${styles.actionButtonDanger}`}
                                                >
                                                    Remover
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className={styles.noRoles}>Sin roles asignados</p>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Modal para asignar rol */}
            {showAssignModal && selectedUser && (
                <div className={styles.modalOverlay}>
                    <div className={styles.modal}>
                        <div className={styles.modalHeader}>
                            <h3 className={styles.modalTitle}>
                                Asignar Rol a {selectedUser.nombre}
                            </h3>
                            <button
                                onClick={() => setShowAssignModal(false)}
                                className={styles.modalClose}
                            >
                                ×
                            </button>
                        </div>

                        <div className={styles.modalContent}>
                            <div className={styles.formGroup}>
                                <label className={styles.formLabel}>Seleccionar Rol:</label>
                                <select
                                    value={selectedRole}
                                    onChange={(e) => setSelectedRole(e.target.value)}
                                    className={styles.formSelect}
                                >
                                    <option value="">Selecciona un rol...</option>
                                    {roles.map(role => (
                                        <option key={role.id} value={role.id}>
                                            {role.nombre}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className={styles.modalActions}>
                            <button
                                onClick={() => setShowAssignModal(false)}
                                className={`${styles.actionButton} ${styles.actionButtonSecondary}`}
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleAssignRole}
                                disabled={!selectedRole}
                                className={`${styles.actionButton} ${styles.actionButtonPrimary}`}
                            >
                                Asignar Rol
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UsersManager;

/*
INTEGRACIÓN FUTURA CON GRAPHQL:
- Descomentar las importaciones de @apollo/client y queries/mutations
- Restaurar la lógica original de handleAssignRole y handleRemoveRole
- Reemplazar datos mock con llamadas reales a la API
- Restaurar refetchUsers después de operaciones
*/ 