import React from 'react';
import { useTheme } from '../../hooks/useTheme';
import ThemeToggle from '../ThemeToggle';
import styles from './ThemeDemo.module.css';

const ThemeDemo = () => {
    const { theme, isDark, isLight } = useTheme();

    return (
        <div className={styles.demoContainer}>
            <div className={styles.header}>
                <h1 className={styles.title}>Demostración del Sistema de Temas</h1>
                <p className={styles.subtitle}>
                    Tema actual: <span className={styles.themeName}>{isDark ? 'Oscuro' : 'Claro'}</span>
                </p>
                <ThemeToggle className={styles.demoToggle} />
            </div>

            <div className={styles.sections}>
                {/* Tonos Sutiles Demo */}
                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>Tonos Sutiles sobre Diferentes Fondos</h2>

                    <div className={styles.subtleDemo}>
                        <div className={styles.subtleGroup}>
                            <h3>Primary-50 (#2a2a2a) sobre:</h3>
                            <div className={styles.subtleGrid}>
                                <div className={styles.subtleItem} style={{ backgroundColor: 'var(--md-sidebar-background)' }}>
                                    <div className={styles.subtleBox} style={{ backgroundColor: 'var(--md-primary-50)' }}>
                                        <span>Sidebar</span>
                                    </div>
                                </div>
                                <div className={styles.subtleItem} style={{ backgroundColor: 'var(--md-topbar-background)' }}>
                                    <div className={styles.subtleBox} style={{ backgroundColor: 'var(--md-primary-50)' }}>
                                        <span>TopBar</span>
                                    </div>
                                </div>
                                <div className={styles.subtleItem} style={{ backgroundColor: 'var(--md-content-background)' }}>
                                    <div className={styles.subtleBox} style={{ backgroundColor: 'var(--md-primary-50)' }}>
                                        <span>Contenido</span>
                                    </div>
                                </div>
                                <div className={styles.subtleItem} style={{ backgroundColor: 'var(--md-content-card)' }}>
                                    <div className={styles.subtleBox} style={{ backgroundColor: 'var(--md-primary-50)' }}>
                                        <span>Card</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className={styles.subtleGroup}>
                            <h3>Secondary-50 (#1a1a1a) sobre:</h3>
                            <div className={styles.subtleGrid}>
                                <div className={styles.subtleItem} style={{ backgroundColor: 'var(--md-sidebar-background)' }}>
                                    <div className={styles.subtleBox} style={{ backgroundColor: 'var(--md-secondary-50)' }}>
                                        <span>Sidebar</span>
                                    </div>
                                </div>
                                <div className={styles.subtleItem} style={{ backgroundColor: 'var(--md-topbar-background)' }}>
                                    <div className={styles.subtleBox} style={{ backgroundColor: 'var(--md-secondary-50)' }}>
                                        <span>TopBar</span>
                                    </div>
                                </div>
                                <div className={styles.subtleItem} style={{ backgroundColor: 'var(--md-content-background)' }}>
                                    <div className={styles.subtleBox} style={{ backgroundColor: 'var(--md-secondary-50)' }}>
                                        <span>Contenido</span>
                                    </div>
                                </div>
                                <div className={styles.subtleItem} style={{ backgroundColor: 'var(--md-content-card)' }}>
                                    <div className={styles.subtleBox} style={{ backgroundColor: 'var(--md-secondary-50)' }}>
                                        <span>Card</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Layout Demo */}
                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>Jerarquía del Layout</h2>

                    <div className={styles.layoutDemo}>
                        <div className={styles.layoutRow}>
                            <div className={styles.layoutLabel}>Sidebar:</div>
                            <div
                                className={styles.layoutBox}
                                style={{ backgroundColor: 'var(--md-sidebar-background)' }}
                            >
                                <span>Fondo del Sidebar</span>
                            </div>
                        </div>

                        <div className={styles.layoutRow}>
                            <div className={styles.layoutLabel}>TopBar:</div>
                            <div
                                className={styles.layoutBox}
                                style={{ backgroundColor: 'var(--md-topbar-background)' }}
                            >
                                <span>Fondo del TopBar</span>
                            </div>
                        </div>

                        <div className={styles.layoutRow}>
                            <div className={styles.layoutLabel}>Contenido:</div>
                            <div
                                className={styles.layoutBox}
                                style={{ backgroundColor: 'var(--md-content-background)' }}
                            >
                                <span>Fondo del Contenido Principal</span>
                            </div>
                        </div>

                        <div className={styles.layoutRow}>
                            <div className={styles.layoutLabel}>Cards:</div>
                            <div
                                className={styles.layoutBox}
                                style={{ backgroundColor: 'var(--md-content-card)' }}
                            >
                                <span>Fondo de las Cards</span>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Paleta de Colores */}
                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>Paleta de Colores</h2>

                    <div className={styles.colorGrid}>
                        <div className={styles.colorGroup}>
                            <h3>Primarios</h3>
                            <div className={styles.colorSwatches}>
                                {[50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map(shade => (
                                    <div
                                        key={shade}
                                        className={styles.colorSwatch}
                                        style={{ backgroundColor: `var(--md-primary-${shade})` }}
                                    >
                                        <span className={styles.colorLabel}>{shade}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className={styles.colorGroup}>
                            <h3>Secundarios</h3>
                            <div className={styles.colorSwatches}>
                                {[50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map(shade => (
                                    <div
                                        key={shade}
                                        className={styles.colorSwatch}
                                        style={{ backgroundColor: `var(--md-secondary-${shade})` }}
                                    >
                                        <span className={styles.colorLabel}>{shade}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className={styles.colorGroup}>
                            <h3>Superficies</h3>
                            <div className={styles.colorSwatches}>
                                {[50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map(shade => (
                                    <div
                                        key={shade}
                                        className={styles.colorSwatch}
                                        style={{ backgroundColor: `var(--md-surface-${shade})` }}
                                    >
                                        <span className={styles.colorLabel}>{shade}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Componentes */}
                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>Componentes</h2>

                    <div className={styles.componentsGrid}>
                        {/* Cards */}
                        <div className={styles.componentGroup}>
                            <h3>Cards</h3>
                            <div className={styles.card} style={{ backgroundColor: 'var(--md-card-background)', border: '1px solid var(--md-card-border)' }}>
                                <h4>Card Básica</h4>
                                <p>Esta es una card con el fondo del tema actual.</p>
                            </div>
                            <div className={styles.card} style={{ backgroundColor: 'var(--md-card-hover)', border: '1px solid var(--md-card-border)' }}>
                                <h4>Card Hover</h4>
                                <p>Esta card simula el estado hover.</p>
                            </div>
                        </div>

                        {/* Botones */}
                        <div className={styles.componentGroup}>
                            <h3>Botones</h3>
                            <div className={styles.buttonGroup}>
                                <button className={styles.primaryButton}>
                                    Botón Primario
                                </button>
                                <button className={styles.secondaryButton}>
                                    Botón Secundario
                                </button>
                                <button className={styles.textButton}>
                                    Botón Texto
                                </button>
                            </div>
                        </div>

                        {/* Inputs */}
                        <div className={styles.componentGroup}>
                            <h3>Inputs</h3>
                            <div className={styles.inputGroup}>
                                <input
                                    type="text"
                                    placeholder="Input básico"
                                    className={styles.input}
                                    style={{
                                        backgroundColor: 'var(--md-input-background)',
                                        border: '1px solid var(--md-input-border)',
                                        color: 'var(--md-text-primary)'
                                    }}
                                />
                                <input
                                    type="text"
                                    placeholder="Input con focus"
                                    className={styles.input}
                                    style={{
                                        backgroundColor: 'var(--md-input-focus)',
                                        border: '1px solid var(--md-primary-500)',
                                        color: 'var(--md-text-primary)'
                                    }}
                                />
                            </div>
                        </div>

                        {/* Navegación */}
                        <div className={styles.componentGroup}>
                            <h3>Navegación</h3>
                            <nav className={styles.demoNav}>
                                <a href="#" className={styles.navLink}>Inicio</a>
                                <a href="#" className={styles.navLink}>Productos</a>
                                <a href="#" className={styles.navLink}>Servicios</a>
                                <a href="#" className={styles.navLink}>Contacto</a>
                            </nav>
                        </div>
                    </div>
                </section>

                {/* Jerarquía Visual */}
                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>Jerarquía Visual</h2>

                    <div className={styles.hierarchyGrid}>
                        <div className={styles.hierarchyLevel}>
                            <h3>Nivel 1 - Fondo Principal</h3>
                            <div className={styles.hierarchyBox} style={{ backgroundColor: 'var(--md-background-primary)' }}>
                                <p>Fondo principal del tema</p>
                            </div>
                        </div>

                        <div className={styles.hierarchyLevel}>
                            <h3>Nivel 2 - Fondo Secundario</h3>
                            <div className={styles.hierarchyBox} style={{ backgroundColor: 'var(--md-background-secondary)' }}>
                                <p>Fondo secundario para secciones</p>
                            </div>
                        </div>

                        <div className={styles.hierarchyLevel}>
                            <h3>Nivel 3 - Cards</h3>
                            <div className={styles.hierarchyBox} style={{ backgroundColor: 'var(--md-card-background)', border: '1px solid var(--md-card-border)' }}>
                                <p>Cards y contenedores de contenido</p>
                            </div>
                        </div>

                        <div className={styles.hierarchyLevel}>
                            <h3>Nivel 4 - Elementos Interactivos</h3>
                            <div className={styles.hierarchyBox} style={{ backgroundColor: 'var(--md-button-secondary)' }}>
                                <p>Botones y elementos interactivos</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Textos */}
                <section className={styles.section}>
                    <h2 className={styles.sectionTitle}>Tipografía</h2>

                    <div className={styles.typographyGrid}>
                        <div className={styles.textExample}>
                            <h1 style={{ color: 'var(--md-text-primary)' }}>Título Principal</h1>
                            <h2 style={{ color: 'var(--md-text-primary)' }}>Subtítulo</h2>
                            <p style={{ color: 'var(--md-text-primary)' }}>
                                Este es un párrafo con texto primario. El texto primario se usa para el contenido principal.
                            </p>
                            <p style={{ color: 'var(--md-text-secondary)' }}>
                                Este es un párrafo con texto secundario. El texto secundario se usa para información menos importante.
                            </p>
                            <p style={{ color: 'var(--md-text-disabled)' }}>
                                Este texto está deshabilitado y tiene menor opacidad.
                            </p>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
};

export default ThemeDemo; 