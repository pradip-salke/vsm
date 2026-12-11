import type { Metadata } from 'next';
import { withSeo } from '@/lib/seo';
import { FacultyDirectoryPage } from './FacultyDirectoryPage';

const metadata: Metadata = {
  title: { absolute: 'Teaching Faculty | Valia School of Management' },
  description: 'Meet the experienced academic and industry faculty at Valia School of Management.',
  alternates: { canonical: '/faculty/' },
};

export async function generateMetadata(): Promise<Metadata> {
  return withSeo('/faculty/', metadata);
}

export default function FacultyPage() {
  return <FacultyDirectoryPage />;
}
