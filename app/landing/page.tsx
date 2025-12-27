import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Eureka Suite | Punto de venta y administración para negocios en México",
  description:
    "Descubre Eureka Suite, la plataforma POS en la nube para tienditas y pymes mexicanas. Controla ventas, inventario y facturación electrónica con planes flexibles.",
  openGraph: {
    title: "Eureka Suite | Punto de venta todo en uno",
    description:
      "Administra ventas, inventario y facturación electrónica desde cualquier dispositivo. Planes flexibles para cada etapa de tu negocio.",
    url: "https://eurekasuite.mx/landing",
    siteName: "Eureka Suite",
    locale: "es_MX",
    type: "website",
  },
  alternates: {
    canonical: "https://eurekasuite.mx/landing",
  },
};

const featureHighlights = [
  {
    title: "Control de inventario en tiempo real",
    description:
      "Visualiza existencias, recibe alertas de bajo stock y evita pérdidas por falta de producto.",
  },
  {
    title: "Historial de ventas y reportes",
    description:
      "Analiza tus ventas por día, producto o sucursal con reportes claros listos para exportar.",
  },
  {
    title: "Acceso desde cualquier dispositivo",
    description:
      "Opera tu punto de venta desde tablet, computadora o móvil, donde quiera que estés.",
  },
  {
    title: "Multiusuario según tu plan",
    description:
      "Invita a tu equipo con roles y permisos para mantener el control sin complicaciones.",
  },
  {
    title: "Facturación electrónica integrada",
    description:
      "Genera CFDI directamente desde Eureka Suite en planes con facturación incluida.",
  },
  {
    title: "Membresías que crecen contigo",
    description:
      "Cada nivel desbloquea más empresas, usuarios y herramientas para tu operación.",
  },
];

const posMockProducts = [
  { name: "Café Latte", price: "$48.00" },
  { name: "Croissant", price: "$22.00" },
  { name: "Americano", price: "$36.00" },
  { name: "Pastel Red Velvet", price: "$58.00" },
];

const posTicketItems = [
  { name: "Café Latte", qty: 2, price: "$96.00" },
  { name: "Brownie", qty: 1, price: "$28.00" },
  { name: "Croissant", qty: 2, price: "$44.00" },
];

const plans = [
  {
    name: "Básico",
    price: "$15 MXN / mes",
    audience: "Ideal para tienditas o emprendedores individuales.",
    limits: ["1 empresa", "1 usuario adicional + owner"],
    includes: [
      "Punto de venta básico",
      "Registro de ventas",
      "Inventario básico",
      "Reportes simples",
    ],
    badge: "Incluye lo esencial para comenzar",
    ctaLabel: "Empezar con Básico",
  },
  {
    name: "Emprendedor",
    price: "Por definir",
    audience: "Hecho para negocios en crecimiento con varios puntos de venta.",
    limits: ["Hasta 3 empresas", "Hasta 5 usuarios", "Facturación electrónica: 30 CFDI/mes"],
    includes: [
      "Todo lo del plan Básico",
      "Facturación electrónica limitada",
      "Reportes mejorados",
    ],
    badge: "Desbloquea facturación electrónica",
    ctaLabel: "Solicitar precio",
  },
  {
    name: "Pro",
    price: "Por definir",
    audience: "Perfecto para pymes con alto movimiento y más equipos.",
    limits: ["Hasta 5 empresas", "Hasta 10 usuarios", "Facturación electrónica: 300 CFDI/mes"],
    includes: [
      "Todo lo del plan Emprendedor",
      "Reportes avanzados",
      "Soporte con mejor tiempo de respuesta",
      "Integraciones adicionales (contabilidad, e-commerce)",
    ],
    badge: "Plan recomendado",
    ctaLabel: "Hablar con ventas",
    recommended: true,
  },
  {
    name: "Enterprise",
    price: "Por definir",
    priceNote: "Contáctanos",
    audience: "Pensado para cadenas y empresas con alto volumen.",
    limits: ["Empresas ilimitadas", "Usuarios ilimitados", "Facturación electrónica ilimitada"],
    includes: [
      "Todo lo del plan Pro",
      "Soporte prioritario",
      "Capacitación y onboarding",
      "Personalización de módulos clave",
    ],
    badge: "Solución a la medida",
    ctaLabel: "Agendar demo",
  },
];

const howItWorksSteps = [
  "Regístrate y crea tu empresa en minutos.",
  "Configura productos, listas de precios e inventario.",
  "Empieza a vender con el punto de venta en caja o móvil.",
  "Genera reportes y facturas electrónicas según tu plan.",
];

const testimonials = [
  {
    quote:
      "Desde que usamos Eureka Suite tenemos inventorios exactos y facturamos sin estrés. Ideal para nuestra tiendita.",
    author: "María López",
    business: "Mini súper La Esquina",
  },
  {
    quote:
      "La implementación fue rapidísima y ahora tenemos visibilidad de ventas en todas las sucursales.",
    author: "Jorge Hernández",
    business: "Cafeterías Café Norte",
  },
];

const businessTypes = ["Tienditas", "Papelerías", "Cafeterías", "Boutiques", "Farmacias", "Ferreterías"];

const faqs = [
  {
    question: "¿Puedo cambiar de plan más adelante?",
    answer:
      "Sí. Puedes subir o bajar de plan cuando tu negocio lo necesite; los cambios aplican al siguiente ciclo de facturación.",
  },
  {
    question: "¿La facturación electrónica está incluida en todos los planes?",
    answer:
      "Solo los planes Emprendedor, Pro y Enterprise incluyen facturación electrónica con distintos límites de CFDI por mes.",
  },
  {
    question: "¿Necesito instalar algo?",
    answer:
      "No. Eureka Suite funciona 100% en la nube; solo necesitas un navegador moderno y conexión a internet.",
  },
  {
    question: "¿Puedo cancelar cuando quiera?",
    answer:
      "Claro. No tenemos contratos forzosos y puedes cancelar desde tu panel de administración en cualquier momento.",
  },
  {
    question: "¿Ofrecen capacitación o soporte?",
    answer:
      "Sí. Los planes Pro y Enterprise incluyen onboarding y soporte prioritario. En planes Básico y Emprendedor tienes soporte por chat y correo.",
  },
  {
    question: "¿Puedo operar varias sucursales?",
    answer:
      "Sí. Cada plan incrementa el número de empresas y usuarios que puedes gestionar desde la misma cuenta.",
  },
];

export default function LandingPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.branding}>
          <Image
            src="/eklogo.jpg"
            alt="Logo de Eureka Suite"
            width={40}
            height={40}
            className={styles.brandLogo}
            priority
          />
          <span className={styles.brandName}>Eureka Suite</span>
        </div>
        <nav className={styles.nav}>
          <Link href="#que-es" data-analytics-id="nav-que-es">
            Qué es
          </Link>
          <Link href="#beneficios" data-analytics-id="nav-beneficios">
            Beneficios
          </Link>
          <Link href="#pricing" data-analytics-id="nav-pricing">
            Planes
          </Link>
          <Link href="#faq" data-analytics-id="nav-faq">
            FAQ
          </Link>
          <Link href="/pos" className={styles.navLogin} data-analytics-id="nav-login">
            Ingresar
          </Link>
          <Link
            href="#pricing"
            className={styles.navCta}
            data-analytics-id="nav-cta"
          >
            Ver planes
          </Link>
        </nav>
      </header>

      <main className={styles.main}>
        <section id="hero" className={`${styles.section} ${styles.hero}`}>
          <div className={styles.heroContent}>
            <h1 className={styles.heroTitle}>Eureka Suite: tu punto de venta todo en uno</h1>
            <p className={styles.heroSubtitle}>
              Administra ventas, inventario y facturación desde cualquier dispositivo. Diseñado para
              tienditas, emprendedores y pymes que necesitan crecer sin perder el control.
            </p>
            <div className={styles.heroCtas}>
              <Link href="#pricing" className={styles.primaryCta} data-analytics-id="hero-primary-cta">
                Empezar ahora
              </Link>
              <Link
                href="#pricing"
                className={styles.secondaryCta}
                data-analytics-id="hero-secondary-cta"
              >
                Ver planes y precios
              </Link>
            </div>
            <ul className={styles.heroHighlights}>
              <li>Facturación electrónica disponible en planes superiores</li>
              <li>Soporte en español y actualizaciones automáticas</li>
              <li>Sin contratos forzosos: cancela cuando quieras</li>
            </ul>
          </div>
          <div className={styles.heroMockup}>
            <div className={styles.posMockup}>
              <div className={styles.posHeader}>
                <div>
                  <span className={styles.posTitle}>Punto de venta</span>
                  <span className={styles.posSubtitle}>Sucursal Centro · Caja 1</span>
                </div>
                <div className={styles.posStatus}>
                  <span className={styles.posBadge}>Turno activo</span>
                  <span>13:45</span>
                </div>
              </div>
              <div className={styles.posBody}>
                <div className={styles.productSection}>
                  <span className={styles.sectionLabel}>Productos destacados</span>
                  <div className={styles.productGrid}>
                    {posMockProducts.map((product) => (
                      <div key={product.name} className={styles.productCard}>
                        <span className={styles.productThumb} />
                        <div className={styles.productInfo}>
                          <strong>{product.name}</strong>
                          <span>{product.price}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={styles.quickActions}>
                    <button type="button">Buscar producto</button>
                    <button type="button">Clientes frecuentes</button>
                    <button type="button">Notas de ticket</button>
                  </div>
                </div>
                <div className={styles.ticketPanel}>
                  <div className={styles.ticketHeader}>
                    <span>Ticket actual</span>
                    <span>#000234</span>
                  </div>
                  <div className={styles.ticketItems}>
                    {posTicketItems.map((item) => (
                      <div key={item.name} className={styles.ticketItem}>
                        <div>
                          <span className={styles.ticketQty}>{item.qty}×</span>
                          <span className={styles.ticketName}>{item.name}</span>
                        </div>
                        <span className={styles.ticketPrice}>{item.price}</span>
                      </div>
                    ))}
                  </div>
                  <div className={styles.ticketTotals}>
                    <div>
                      <span>Subtotal</span>
                      <strong>$168.00</strong>
                    </div>
                    <div>
                      <span>IVA</span>
                      <strong>$27.00</strong>
                    </div>
                    <div className={styles.ticketTotal}>
                      <span>Total</span>
                      <strong>$195.00</strong>
                    </div>
                  </div>
                  <div className={styles.paymentSummary}>
                    <span>Cliente: Público general</span>
                    <span>Pago mixto disponible</span>
                  </div>
                </div>
              </div>
              <div className={styles.posFooter}>
                <button type="button" className={styles.secondaryAction}>
                  Guardar ticket
                </button>
                <button type="button" className={styles.primaryAction}>
                  Cobrar $195.00
                </button>
              </div>
            </div>
          </div>
        </section>

        <section id="que-es" className={`${styles.section} ${styles.intro}`}>
          <div className={styles.sectionHeader}>
            <h2>¿Qué es Eureka Suite?</h2>
            <p>
              Eureka Suite es un sistema de punto de venta en la nube hecho para negocios mexicanos
              que buscan vender más y administrar mejor. Controla caja, inventario, clientes,
              proveedores y reportes desde un solo lugar, con acceso seguro desde cualquier
              dispositivo.
            </p>
          </div>
          <div className={styles.introGrid}>
            <article>
              <h3>En caja</h3>
              <p>Registra cada venta con rapidez, aplica descuentos y controla tus cortes de caja.</p>
            </article>
            <article>
              <h3>Inventario</h3>
              <p>Actualiza existencias en tiempo real y recibe alertas cuando tus productos se agotan.</p>
            </article>
            <article>
              <h3>Clientes y proveedores</h3>
              <p>Gestiona tu cartera y mejora el seguimiento con historial centralizado.</p>
            </article>
            <article>
              <h3>Reportes</h3>
              <p>Obtén reportes básicos y avanzados según tu plan para tomar decisiones estratégicas.</p>
            </article>
          </div>
        </section>

        <section id="beneficios" className={`${styles.section} ${styles.features}`}>
          <div className={styles.sectionHeader}>
            <h2>Beneficios que impulsan tu negocio</h2>
            <p>Conoce las capacidades clave de Eureka Suite y cómo cada plan desbloquea más valor.</p>
          </div>
          <div className={styles.featuresGrid}>
            {featureHighlights.map((feature) => (
              <div key={feature.title} className={styles.featureCard}>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="pricing" className={`${styles.section} ${styles.pricing}`}>
          <div className={styles.sectionHeader}>
            <h2>Planes flexibles para cada etapa de tu negocio</h2>
            <p>
              Cada nivel incluye todo lo del anterior y desbloquea más empresas, usuarios y herramientas.
              Cambia de plan cuando lo necesites.
            </p>
          </div>
          <div className={styles.billingToggle}>
            <button type="button" className={`${styles.billingOption} ${styles.billingOptionActive}`}>
              Pago mensual
            </button>
            <button type="button" className={styles.billingOption}>
              Pago anual <span>Ahorra 25%</span>
            </button>
          </div>
          <div className={styles.pricingGrid}>
            {plans.map((plan) => (
              <article
                key={plan.name}
                className={`${styles.planCard} ${plan.recommended ? styles.planRecommended : ""}`}
              >
                {plan.recommended ? <span className={styles.planRibbon}>Más popular</span> : null}
                <div className={styles.planContent}>
                  <header className={styles.planHeader}>
                    <span className={styles.planLabel}>Plan</span>
                    <h3 className={styles.planName}>{plan.name}</h3>
                    <div className={styles.planPricing}>
                      <span className={styles.planPrice}>{plan.price}</span>
                      {plan.priceNote ? <span className={styles.planPriceNote}>{plan.priceNote}</span> : null}
                    </div>
                    <p className={styles.planAudience}>{plan.audience}</p>
                    <span className={styles.planBadge}>{plan.badge}</span>
                  </header>
                  <div className={styles.planLists}>
                    <div>
                      <span className={styles.planSectionTitle}>Incluye</span>
                      <ul className={styles.planFeatureList}>
                        {plan.includes.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className={styles.planSectionTitle}>Límites</span>
                      <ul className={styles.planFeatureList}>
                        {plan.limits.map((limit) => (
                          <li key={limit}>{limit}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
                <footer className={styles.planFooter}>
                  <Link
                    href="/contacto"
                    className={styles.planCta}
                    data-analytics-id={`plan-cta-${plan.name.toLowerCase()}`}
                  >
                    {plan.ctaLabel}
                  </Link>
                </footer>
              </article>
            ))}
          </div>
          <p className={styles.pricingNote}>¿Necesitas más? Contáctanos y diseñamos una propuesta a tu medida.</p>
        </section>

        <section id="como-funciona" className={`${styles.section} ${styles.howItWorks}`}>
          <div className={styles.sectionHeader}>
            <h2>Listo para vender en 4 pasos</h2>
            <p>Implementación rápida para que tu negocio empiece a operar en cuestión de horas.</p>
          </div>
          <ol className={styles.stepsList}>
            {howItWorksSteps.map((step, index) => (
              <li key={step} className={styles.stepItem}>
                <span className={styles.stepNumber}>{index + 1}</span>
                <p>{step}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="testimonios" className={`${styles.section} ${styles.testimonials}`}>
          <div className={styles.sectionHeader}>
            <h2>Historias de negocios reales</h2>
            <p>Clientes que confiaron en Eureka Suite para profesionalizar su operación.</p>
          </div>
          <div className={styles.testimonialGrid}>
            {testimonials.map((testimonial) => (
              <figure key={testimonial.author} className={styles.testimonialCard}>
                <blockquote>{testimonial.quote}</blockquote>
                <figcaption>
                  <strong>{testimonial.author}</strong>
                  <span>{testimonial.business}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className={styles.businessTypes}>
            {businessTypes.map((type) => (
              <span key={type}>{type}</span>
            ))}
          </div>
        </section>

        <section id="faq" className={`${styles.section} ${styles.faq}`}>
          <div className={styles.sectionHeader}>
            <h2>Preguntas frecuentes</h2>
            <p>Resolvemos tus dudas antes de que contrates.</p>
          </div>
          <div className={styles.faqList}>
            {faqs.map((faq) => (
              <details key={faq.question} className={styles.faqItem}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
          <div className={styles.faqCta}>
            <span>¿Aún tienes preguntas?</span>
            <Link href="/soporte" data-analytics-id="faq-cta">
              Habla con nuestro equipo
            </Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerBrand}>
          <Image
            src="/eklogo.jpg"
            alt="Eureka Suite"
            width={36}
            height={36}
            className={styles.brandLogo}
          />
          <p>
            Eureka Suite © {new Date().getFullYear()}. La plataforma POS que impulsa a los negocios
            mexicanos.
          </p>
        </div>
        <div className={styles.footerLinks}>
          <Link href="/terminos" data-analytics-id="footer-terminos">
            Términos y condiciones
          </Link>
          <Link href="/privacidad" data-analytics-id="footer-privacidad">
            Aviso de privacidad
          </Link>
          <Link href="/soporte" data-analytics-id="footer-soporte">
            Soporte / contacto
          </Link>
        </div>
        <div className={styles.footerSocial}>
          <span>Síguenos</span>
          <div className={styles.socialIcons}>
            <Link href="https://www.facebook.com" data-analytics-id="footer-facebook">
              Facebook
            </Link>
            <Link href="https://www.instagram.com" data-analytics-id="footer-instagram">
              Instagram
            </Link>
            <Link href="https://www.youtube.com" data-analytics-id="footer-youtube">
              YouTube
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
