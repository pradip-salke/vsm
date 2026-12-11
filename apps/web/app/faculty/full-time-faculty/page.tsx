import type { Metadata } from 'next';
import { withSeo } from '@/lib/seo';
import { FACULTY_GROUPS, FacultyDirectoryPage } from '../FacultyDirectoryPage';

const path = FACULTY_GROUPS['full-time'].path;
const metadata: Metadata = {
  title: { absolute: 'Full-time Faculty | Valia School of Management' },
  description: 'Meet the full-time faculty at Valia School of Management.',
  alternates: { canonical: path },
};

export async function generateMetadata(): Promise<Metadata> {
  return withSeo(path, metadata);
}

export default function FulltimeFacultyPage() {
  return <FacultyDirectoryPage group="full-time" />;
}
