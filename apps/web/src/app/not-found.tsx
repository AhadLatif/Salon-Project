import { Button } from '@salon/ui';
import { FileQuestion, MoveLeft } from 'lucide-react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-gray-50 px-4">
      <div className="flex max-w-md flex-col items-center space-y-8 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gray-100">
          <FileQuestion className="h-10 w-10 text-gray-400" strokeWidth={1.5} />
        </div>
        <div className="space-y-3">
          <h1 className="text-3xl font-semibold tracking-tight text-primary">Page not found</h1>
          <p className="text-base text-muted-foreground">
            We couldn't find the page you're looking for. It might have been moved, deleted, or
            perhaps the URL is incorrect.
          </p>
        </div>
        <Button asChild variant="default" className="gap-2">
          <Link href="/">
            <MoveLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </Button>
      </div>
    </div>
  );
}
