import { Button } from '@salon/ui';
import { ArrowLeft, Search } from 'lucide-react';
import Link from 'next/link';
import { PublicStatus } from '@/features/marketplace/public-status';

export default function NotFound() {
  return (
    <PublicStatus
      icon={<Search size={23} />}
      title="Page not found"
      message="That page may have moved or the address may be incorrect. You can still browse studios from the marketplace."
    >
      <Button asChild>
        <Link href="/#studios">
          <ArrowLeft size={17} aria-hidden="true" /> Browse studios
        </Link>
      </Button>
    </PublicStatus>
  );
}
