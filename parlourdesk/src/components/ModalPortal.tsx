import { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface ModalPortalProps {
  children: ReactNode;
  zIndexClass?: string;
  onBackdropClick?: () => void;
}

/**
 * Renders modal overlays directly into `document.body` so ancestor
 * `transform` / `backdrop-filter` / `overflow` rules never push modals off-screen.
 * Centers reliably in the dynamic viewport (`100dvh`) across mobile & desktop.
 */
export function ModalPortal({
  children,
  zIndexClass = 'z-[85]',
  onBackdropClick,
}: ModalPortalProps) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex h-[100dvh] w-screen items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm`}
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && onBackdropClick) {
          onBackdropClick();
        }
      }}
    >
      {children}
    </div>,
    document.body
  );
}
