import { lazy, Suspense } from 'react';

const CrystalCanvas = lazy(() => import('./CrystalCanvas').then((module) => ({ default: module.CrystalCanvas })));

// The 3D backdrop is decoration. Loading it on demand keeps the three.js module
// out of the first download, so text and controls arrive sooner.
export function DeferredCrystal() {
  return (
    <Suspense fallback={null}>
      <CrystalCanvas />
    </Suspense>
  );
}
