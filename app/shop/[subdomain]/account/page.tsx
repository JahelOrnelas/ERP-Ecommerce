'use client';

import { useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';

export default function AccountPage() {
  const router = useRouter();
  const params = useParams();
  const subdomain = params.subdomain as string;

  useEffect(() => {
    // Redirigir a perfil por defecto
    router.replace(`/shop/${subdomain}/account/profile`);
  }, [router, subdomain]);

  return null;
}
