import { DocsShell } from '@/components/shell';

export default function DocsLayout({ children }: LayoutProps<'/[lang]/docs'>) {
  return <DocsShell section="docs">{children}</DocsShell>;
}
