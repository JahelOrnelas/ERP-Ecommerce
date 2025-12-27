'use client';

import React, { useState, useEffect } from 'react';
import { Building2, Users, Shield, Settings, DollarSign, Globe, CreditCard, Printer, Palette, FileText, Hash } from 'lucide-react';
import BranchesSettings from './Branches/BranchesSettings';
import BranchForm from './Branches/BranchForm';
import RolesSettings from './Roles/RolesSettings';
import RoleForm from './Roles/RoleForm';
import UsersSettings from './Users/UsersSettings';
import UserForm from './Users/UserForm';
import PriceListsSettings from './PriceLists/PriceListsSettings';
import PriceListForm from './PriceLists/PriceListForm';
import OnlineCatalogSettings from './OnlineCatalog/OnlineCatalogSettings';
import CashboxesSettings from './Cashboxes/CashboxesSettings';
import CashboxForm from './Cashboxes/CashboxForm';
import PrintersSettings from './Printers/PrintersSettings';
import SubscriptionSettings from './Subscription/SubscriptionSettings';
import BrandingSettings from './Branding/BrandingSettings';
import BillingSettings from './Billing/BillingSettings';
import FolioSeriesSettings from './FolioSeries/FolioSeriesSettings';
import PermissionGate from '../UI/PermissionGate/PermissionGate';
import { usePermissions } from '../../hooks/usePermissions';
import { useUser } from '../../contexts/UserContext';
import { useSubscription } from '../../hooks/useSubscription';
import styles from './SettingsMain.module.css';

const SettingsMain = ({ initialScreen = null }) => {
  const [activeScreen, setActiveScreen] = useState(initialScreen || 'overview');
  const [screenProps, setScreenProps] = useState(null);
  const { hasPermission } = usePermissions();
  const { user, scope } = useUser();
  const { hasUnlimitedAccess } = useSubscription();

  // Verificar si el usuario es OWNER del tenant
  const isOwner = scope === 'TENANT' && user?.role === 'OWNER';

  // Si tiene acceso ilimitado y está en la pantalla de suscripción, redirigir a overview
  useEffect(() => {
    if (hasUnlimitedAccess && activeScreen === 'subscription') {
      setActiveScreen('overview');
    }
  }, [hasUnlimitedAccess, activeScreen]);

  // Escuchar eventos para cambiar la pantalla activa
  useEffect(() => {
    const handleNavigateToSettingsScreen = (event) => {
      const { screenId } = event.detail;
      if (screenId) {
        setActiveScreen(screenId);
      }
    };

    window.addEventListener('navigateToSettingsScreen', handleNavigateToSettingsScreen);

    return () => {
      window.removeEventListener('navigateToSettingsScreen', handleNavigateToSettingsScreen);
    };
  }, []);

  // Si se pasa initialScreen como prop, establecerlo
  useEffect(() => {
    if (initialScreen) {
      setActiveScreen(initialScreen);
    }
  }, [initialScreen]);

  const menuOptions = [
    {
      id: 'overview',
      title: 'Resumen',
      icon: <Settings size={20} />,
      description: 'Vista general de la configuración',
      permission: ['SETTINGS_VIEW', 'BRANCHES_VIEW', 'CASHBOXES_VIEW', 'USERS_VIEW', 'ROLES_VIEW', 'PRICE_LISTS_VIEW', 'SETTINGS_PRINTERS_VIEW', 'SETTINGS_FOLIO_SERIES_VIEW', 'SETTINGS_ONLINE_CATALOG_VIEW', 'SETTINGS_BRANDING_VIEW', 'BILLING_MANAGE_CONFIG']
    },
    {
      id: 'branches',
      title: 'Sucursales',
      icon: <Building2 size={20} />,
      description: 'Gestión de sucursales',
      permission: 'BRANCHES_VIEW'
    },
    {
      id: 'cashboxes',
      title: 'Cajas',
      icon: <CreditCard size={20} />,
      description: 'Gestión de cajas registradoras',
      permission: 'CASHBOXES_VIEW'
    },
    {
      id: 'printers',
      title: 'Impresoras',
      icon: <Printer size={20} />,
      description: 'Configuración de impresoras y dispositivos locales',
      permission: 'SETTINGS_PRINTERS_VIEW'
    },
    {
      id: 'users',
      title: 'Usuarios',
      icon: <Users size={20} />,
      description: 'Gestión de usuarios',
      permission: 'USERS_VIEW'
    },
    {
      id: 'roles',
      title: 'Roles',
      icon: <Shield size={20} />,
      description: 'Gestión de roles y permisos',
      permission: 'ROLES_VIEW'
    },
    {
      id: 'price-lists',
      title: 'Listas de Precios',
      icon: <DollarSign size={20} />,
      description: 'Gestión de listas de precios',
      permission: 'PRICE_LISTS_VIEW'
    },
    {
      id: 'online-catalog',
      title: 'Catálogo en Línea',
      icon: <Globe size={20} />,
      description: 'Configuración del catálogo público',
      permission: 'SETTINGS_ONLINE_CATALOG_VIEW'
    },
    {
      id: 'branding',
      title: 'Branding',
      icon: <Palette size={20} />,
      description: 'Personaliza la apariencia de tu POS',
      permission: 'SETTINGS_BRANDING_VIEW'
    },
    {
      id: 'billing',
      title: 'Facturación',
      icon: <FileText size={20} />,
      description: 'Configuración de facturación electrónica CFDI 4.0',
      permission: 'BILLING_MANAGE_CONFIG'
    },
    {
      id: 'folio-series',
      title: 'Series y Folios',
      icon: <Hash size={20} />,
      description: 'Configuración de series y folios consecutivos',
      permission: 'SETTINGS_FOLIO_SERIES_VIEW'
    },
    {
      id: 'subscription',
      title: 'Mi Suscripción',
      icon: <CreditCard size={20} />,
      description: 'Gestiona tu plan y facturación',
      permission: 'SETTINGS_VIEW',
      ownerOnly: true // Solo visible para OWNER
    }
  ];

  // Filtrar opciones del menú según permisos y si es OWNER
  const availableMenuOptions = menuOptions.filter(option => {
    // Si tiene acceso ilimitado, ocultar la opción de suscripción
    if (option.id === 'subscription' && hasUnlimitedAccess) {
      return false;
    }
    // Verificar permisos
    if (option.permission) {
      if (Array.isArray(option.permission)) {
        // Si es un array, verificar si tiene al menos uno de los permisos
        const hasAnyPermission = option.permission.some(perm => hasPermission(perm));
        if (!hasAnyPermission) {
          return false;
        }
      } else {
        // Si es un string, verificar el permiso específico
        if (!hasPermission(option.permission)) {
          return false;
        }
      }
    }
    // Si la opción requiere ser OWNER, verificar
    if (option.ownerOnly && !isOwner) {
      return false;
    }
    return true;
  });

  const handleNavigateToForm = (screenId, props) => {
    setActiveScreen(screenId);
    setScreenProps(props);
  };

  const renderActiveScreen = () => {
    switch (activeScreen) {
      case 'branches':
        return (
          <PermissionGate permission="BRANCHES_VIEW">
            <BranchesSettings onNavigateToForm={handleNavigateToForm} />
          </PermissionGate>
        );
      case 'cashboxes':
        return (
          <PermissionGate permission="CASHBOXES_VIEW">
            <CashboxesSettings onNavigateToForm={handleNavigateToForm} />
          </PermissionGate>
        );
      case 'printers':
        return (
          <PermissionGate permission="SETTINGS_VIEW">
            <PrintersSettings />
          </PermissionGate>
        );
      case 'users':
        return (
          <PermissionGate permission="USERS_VIEW">
            <UsersSettings onNavigateToForm={handleNavigateToForm} />
          </PermissionGate>
        );
      case 'roles':
        return (
          <PermissionGate permission="ROLES_VIEW">
            <RolesSettings onNavigateToForm={handleNavigateToForm} />
          </PermissionGate>
        );
      case 'price-lists':
        return (
          <PermissionGate permission="PRICE_LISTS_VIEW">
            <PriceListsSettings onNavigateToForm={handleNavigateToForm} />
          </PermissionGate>
        );
      case 'online-catalog':
        return (
          <PermissionGate permission="SETTINGS_VIEW">
            <OnlineCatalogSettings />
          </PermissionGate>
        );
      case 'branding':
        return (
          <PermissionGate permission="SETTINGS_VIEW">
            <BrandingSettings />
          </PermissionGate>
        );
      case 'billing':
        return (
          <PermissionGate permission="SETTINGS_VIEW">
            <BillingSettings />
          </PermissionGate>
        );
      case 'folio-series':
        return (
          <PermissionGate permission="SETTINGS_VIEW">
            <FolioSeriesSettings />
          </PermissionGate>
        );
      case 'subscription':
        // Si tiene acceso ilimitado, no mostrar la pantalla de suscripción
        // (El useEffect ya redirige, pero esto es una protección adicional)
        if (hasUnlimitedAccess) {
          return null;
        }
        return (
          <PermissionGate permission="SETTINGS_VIEW">
            <SubscriptionSettings />
          </PermissionGate>
        );
      case 'branch-form':
        return (
          <PermissionGate permission={['BRANCHES_CREATE', 'BRANCHES_EDIT']}>
            <BranchForm {...screenProps} onBack={() => setActiveScreen('branches')} />
          </PermissionGate>
        );
      case 'cashbox-form':
        return (
          <PermissionGate permission={['CASHBOXES_CREATE', 'CASHBOXES_EDIT']}>
            <CashboxForm {...screenProps} onBack={() => setActiveScreen('cashboxes')} />
          </PermissionGate>
        );
      case 'role-form':
        return (
          <PermissionGate permission={['ROLES_CREATE', 'ROLES_EDIT']}>
            <RoleForm {...screenProps} onBack={() => setActiveScreen('roles')} />
          </PermissionGate>
        );
      case 'user-form':
        return (
          <PermissionGate permission={['USERS_CREATE', 'USERS_EDIT']}>
            <UserForm {...screenProps} onBack={() => setActiveScreen('users')} />
          </PermissionGate>
        );
      case 'price-list-form':
        return (
          <PermissionGate permission={['PRICE_LISTS_CREATE', 'PRICE_LISTS_EDIT']}>
            <PriceListForm {...screenProps} onBack={() => setActiveScreen('price-lists')} />
          </PermissionGate>
        );
      default:
        return (
          <div className={styles.overview}>
            <h2>Configuración del Sistema</h2>
            <p>Selecciona una opción del menú para gestionar diferentes aspectos de la configuración.</p>

            <div className={styles.overviewCards}>
              {availableMenuOptions.slice(1).map((option) => (
                <div
                  key={option.id}
                  className={styles.overviewCard}
                  onClick={() => setActiveScreen(option.id)}
                >
                  <div className={styles.cardIcon}>
                    {option.icon}
                  </div>
                  <h3>{option.title}</h3>
                  <p>{option.description}</p>
                </div>
              ))}
            </div>
          </div>
        );
    }
  };

  return (
    <div className={styles.settingsContainer}>
      <div className={styles.settingsSidebar}>
        <div className={styles.sidebarHeader}>
          <h2>Configuración</h2>
        </div>

        <nav className={styles.sidebarNav}>
          {availableMenuOptions.map((option) => (
            <button
              key={option.id}
              className={`${styles.navButton} ${activeScreen === option.id ? styles.active : ''}`}
              onClick={() => setActiveScreen(option.id)}
            >
              <span className={styles.navIcon}>{option.icon}</span>
              <span className={styles.navLabel}>{option.title}</span>
            </button>
          ))}
        </nav>
      </div>

      <div className={styles.settingsContent}>
        {renderActiveScreen()}
      </div>
    </div>
  );
};

export default SettingsMain;
