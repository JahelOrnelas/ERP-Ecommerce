'use client';

import React from 'react';
import MenuLayout from '../../components/MenuLayout/MenuLayout';
import TenantsList from '../../components/Administration/Tenants/TenantsList';
import SubscriptionsList from '../../components/Administration/Subscriptions/SubscriptionsList';
import PlansList from '../../components/Administration/Plans/PlansList';
import SuperAdminsList from '../../components/Administration/SuperAdmins/SuperAdminsList';
import StampPackagesList from '../../components/Administration/StampPackages/StampPackagesList';
import SupportTicketsList from '../../components/Administration/SupportTickets/SupportTicketsList';
import PlatformConfigPanel from '../../components/Administration/PlatformConfig/PlatformConfigPanel';
import { useUser } from '../../contexts/UserContext';
import { Building2, Lock, CreditCard, Package, Shield, LogOut, Monitor, Ticket, MessageSquare, Settings } from 'lucide-react';

export default function AdministracionPage() {
  const { user, tenant, scope, isLoading } = useUser();

  // Verificar que el usuario sea superAdmin
  if (!isLoading && (!user || !user.isSuperAdmin || scope !== 'PLATFORM')) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        padding: '40px',
        textAlign: 'center',
        background: 'var(--md-background-secondary)'
      }}>
        <Lock size={48} style={{ marginBottom: '16px', opacity: 0.5, color: 'var(--md-error-500)' }} />
        <h2 style={{ marginBottom: '8px', color: 'var(--md-text-primary)' }}>Acceso Restringido</h2>
        <p style={{ color: 'var(--md-text-secondary)', marginBottom: '16px' }}>
          Esta área es exclusiva para Super Administradores
        </p>
        <p style={{ fontSize: '0.875rem', color: 'var(--md-text-secondary)' }}>
          No tienes los permisos necesarios para acceder a esta sección
        </p>
      </div>
    );
  }

  // Configuración del menú para el panel administrativo
  const menuOptions: any[] = [
    {
      id: 'tenants',
      label: 'Tenants',
      icon: <Building2 size={20} />,
      screens: [
        {
          id: 'tenants-list',
          title: 'Gestión de Tenants',
          icon: <Building2 size={16} />,
          component: () => <TenantsList />
        }
      ]
    },
    {
      id: 'subscriptions',
      label: 'Membresías',
      icon: <CreditCard size={20} />,
      screens: [
        {
          id: 'subscriptions-list',
          title: 'Gestión de Membresías',
          icon: <CreditCard size={16} />,
          component: () => <SubscriptionsList />
        }
      ]
    },
    {
      id: 'plans',
      label: 'Planes',
      icon: <Package size={20} />,
      screens: [
        {
          id: 'plans-list',
          title: 'Gestión de Planes',
          icon: <Package size={16} />,
          component: () => <PlansList />
        }
      ]
    },
    {
      id: 'stamp-packages',
      label: 'Timbres',
      icon: <Ticket size={20} />,
      screens: [
        {
          id: 'stamp-packages-list',
          title: 'Paquetes de Timbres',
          icon: <Ticket size={16} />,
          component: () => <StampPackagesList />
        }
      ]
    },
    {
      id: 'superadmins',
      label: 'Superadmins',
      icon: <Shield size={20} />,
      screens: [
        {
          id: 'superadmins-list',
          title: 'Gestión de Superadmins',
          icon: <Shield size={16} />,
          component: () => <SuperAdminsList />
        }
      ]
    },
    {
      id: 'support-tickets',
      label: 'Tickets de Soporte',
      icon: <MessageSquare size={20} />,
      screens: [
        {
          id: 'support-tickets-list',
          title: 'Gestión de Tickets',
          icon: <MessageSquare size={16} />,
          component: () => <SupportTicketsList />
        }
      ]
    },
    {
      id: 'platform-config',
      label: 'Configuración',
      icon: <Settings size={20} />,
      screens: [
        {
          id: 'platform-config-panel',
          title: 'Configuración de Plataforma',
          icon: <Settings size={16} />,
          component: () => <PlatformConfigPanel />
        }
      ]
    }
  ];

  const profileOption = {
    label: 'Mi Perfil',
    screens: [
      {
        id: 'profile-main',
        title: 'Mi Perfil',
        component: () => (
          <div style={{ padding: '20px' }}>
            <h2>Mi Perfil</h2>
            <p>Información del super administrador actual</p>
          </div>
        )
      }
    ]
  };

  // Configuración del footer del sidebar
  const footerOptions: any[] = [];

  // Configuración del menú de usuario
  const userMenuOptions = [
    {
      id: 'sessions',
      label: 'Mis sesiones',
      icon: <Monitor size={16} />
    },
    {
      id: 'logout',
      label: 'Cerrar sesión',
      icon: <LogOut size={16} />
    }
  ];

  // Manejar opciones del menú de usuario
  const handleUserMenuOptionClick = async (option: any, user: any) => {
    console.log('Opción seleccionada:', option.id, 'Usuario:', user);

    switch (option.id) {
      case 'sessions':
        window.location.href = '/login';
        break;
      case 'logout':
        if (confirm('¿Estás seguro de que quieres cerrar sesión?')) {
          try {
            const response = await fetch('/api/auth/logout', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({})
            });

            if (response.ok) {
              localStorage.removeItem('eureka_saved_sessions');
              window.location.href = '/login';
            } else {
              console.error('Error en logout:', response.status, response.statusText);
              localStorage.removeItem('eureka_saved_sessions');
              window.location.href = '/login';
            }
          } catch (error) {
            console.error('Error cerrando sesión:', error);
            localStorage.removeItem('eureka_saved_sessions');
            window.location.href = '/login';
          }
        }
        break;
      default:
        console.log('Opción no manejada:', option.id);
    }
  };

  // Mostrar loading mientras se carga el usuario
  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: 'var(--md-background-secondary)'
      }}>
        <p style={{ color: 'var(--md-text-secondary)' }}>Cargando...</p>
      </div>
    );
  }

  return (
    <MenuLayout
      company={{
        name: 'Panel Administrativo',
        branch: 'Sistema',
        logo: null
      }}
      user={{
        name: user?.displayName || 'Super Admin',
        avatar: null,
        role: 'Super Administrador',
        email: user?.email || 'admin@eureka.com'
      }}
      options={menuOptions}
      profileOption={profileOption}
      initialConfig={{
        defaultOption: 'tenants'
      }}
      showActionHistory={false}
      showSearch={false}
      enableMobileMode={true}
      initialSidebarCollapsed={false}
      footerOptions={footerOptions}
      userMenuOptions={userMenuOptions}
      onUserMenuOptionClick={handleUserMenuOptionClick}
      systemVersion="0.1.2"
    />
  );
}

