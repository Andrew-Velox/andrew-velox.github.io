import type { Metadata } from 'next';
import AvatarLab from './AvatarLab';

// A workbench for the hand-drawn avatar while it is being made. Not linked from the site and kept out of search.
export const metadata: Metadata = {
  title: 'Avatar · Mohabbat',
  robots: { index: false, follow: false },
};

export default function AvatarPage() {
  return <AvatarLab />;
}
