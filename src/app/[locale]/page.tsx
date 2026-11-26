import { setRequestLocale } from 'next-intl/server';
import { EditorShell } from './editor-shell';

export default async function EditorPage({ params }: PageProps<'/[locale]'>) {
  const { locale } = await params;
  setRequestLocale(locale as 'it' | 'en');
  return <EditorShell />;
}
