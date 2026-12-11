import type { Metadata } from 'next';
import { withSeo } from '@/lib/seo';
import { FACULTY_GROUPS, FacultyDirectoryPage } from '../FacultyDirectoryPage';

const path = FACULTY_GROUPS['visiting'].path;
const metadata: Metadata = {
  title: { absolute: 'Visiting Faculty | Valia School of Management' },
  description: 'Meet the visiting faculty and industry experts who teach at Valia School of Management.',
  alternates: { canonical: path },
};

export async function generateMetadata(): Promise<Metadata> {
  return withSeo(path, metadata);
}

export default function VisitingFacultyPage() {
  return <FacultyDirectoryPage group="visiting" />;
}
