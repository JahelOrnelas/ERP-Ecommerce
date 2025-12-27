import { Metadata } from 'next';
import { cookies } from 'next/headers';
import { ReactNode } from 'react'
import { ProvidersWithSSE } from '../providers'
import { POSLayoutClient } from './pos-layout-client'
import { generateBrandingInlineScript } from '@/lib/branding/generate-inline-script'

export async function generateMetadata(): Promise<Metadata> {
  try {
    // Leer cookie de branding desde el servidor
    const cookieStore = await cookies();
    const brandingCookie = cookieStore.get('ek_branding');
    
    let pageTitle = 'Eureka Suite';
    let faviconUrl: string | undefined = undefined;
    
    if (brandingCookie?.value) {
      try {
        const brandingData = JSON.parse(brandingCookie.value);
        if (brandingData?.pageTitle) {
          pageTitle = brandingData.pageTitle;
        }
        if (brandingData?.faviconUrl) {
          faviconUrl = brandingData.faviconUrl;
        }
      } catch (e) {
        // Ignorar errores de parsing
      }
    }
    
    return {
      title: pageTitle,
      icons: faviconUrl ? {
        icon: faviconUrl,
        shortcut: faviconUrl,
        apple: faviconUrl,
      } : undefined,
    };
  } catch (error) {
    return {
      title: 'Eureka Suite',
    };
  }
}

export default function POSLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ProvidersWithSSE>
      {/* Script inline que aplica branding antes de React hidrate */}
      <script
        dangerouslySetInnerHTML={{
          __html: generateBrandingInlineScript(),
        }}
      />
      <POSLayoutClient>{children}</POSLayoutClient>
    </ProvidersWithSSE>
  );
}

