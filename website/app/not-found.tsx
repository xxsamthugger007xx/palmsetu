import { Button } from '@/components/ui/Button';
import { StarField } from '@/components/ui/StarField';

export default function NotFound() {
  return (
    <section className="relative isolate overflow-hidden">
      <StarField count={36} seed={3} className="-z-10" />
      <div className="container-page flex min-h-[70vh] flex-col items-center justify-center py-24 text-center">
        <p className="eyebrow">404</p>
        <h1 className="mt-4 font-display text-display">This page is not in the stars</h1>
        <p className="mt-4 max-w-md text-body text-text-secondary">
          The link may be old, or the page may have moved. Everything about Palm Setu is on the home page.
        </p>
        <Button href="/" size="lg" className="mt-8">
          Back to home
        </Button>
      </div>
    </section>
  );
}
