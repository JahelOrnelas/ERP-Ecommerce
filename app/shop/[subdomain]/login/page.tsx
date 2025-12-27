import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import { CatalogLogin } from '@/components/OnlineCatalog/Auth/CatalogLogin';

interface Props {
  params: Promise<{ subdomain: string }>;
}

export default async function LoginPage({ params }: Props) {
  const { subdomain } = await params;

  // Buscar el catálogo por subdomain
  const catalog = await prisma.onlineCatalog.findUnique({
    where: { subdomain: subdomain.toLowerCase() },
    include: {
      tenant: {
        select: {
          id: true,
          name: true,
        }
      }
    }
  });

  if (!catalog || !catalog.isActive) {
    notFound();
  }

  return (
    <CatalogLogin
      subdomain={subdomain}
      catalogConfig={{
        logoUrl: catalog.logoUrl,
        welcomeTitle: catalog.welcomeTitle,
        primaryColor: catalog.primaryColor,
        secondaryColor: catalog.secondaryColor,
      }}
    />
  );
}
