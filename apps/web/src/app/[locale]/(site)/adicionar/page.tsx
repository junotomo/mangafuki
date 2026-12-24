import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { canManage, getViewer } from '@/catalog/access';
import { listSeriesOptions } from '@/catalog/queries';
import { UploadForm } from './UploadForm';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Upload');
  return { title: t('title') };
}

export default async function UploadPage({ params, searchParams }: PageProps<'/[locale]/adicionar'>) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const viewer = await getViewer(await headers());
  if (!canManage(viewer)) notFound();
  const t = await getTranslations('Upload');
  const { manga } = await searchParams;
  return (
    <>
      <h1>{t('title')}</h1>
      <UploadForm series={await listSeriesOptions(viewer)} initial={manga} />
    </>
  );
}
