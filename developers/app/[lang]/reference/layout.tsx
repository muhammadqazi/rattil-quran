import { DocsShell } from '@/components/shell';

export default function ReferenceLayout({ children }: LayoutProps<'/[lang]/reference'>) {
  return <DocsShell section="reference">{children}</DocsShell>;
}
