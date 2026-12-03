import { useEffect, useRef } from 'react';

/**
 * Integrates an open modal/dialog with the browser & Android Back button.
 * Pushes a history entry when opened, closes the modal on `popstate`,
 * and cleans up the synthetic entry if closed via UI button (X / Batal).
 */
export function useModalBackHandler(isOpen: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const pushedRef = useRef(false);
  const closedByPopRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;

    pushedRef.current = true;
    closedByPopRef.current = false;
    window.history.pushState({ __modalOpen: true }, '');

    const handlePopState = () => {
      if (pushedRef.current) {
        pushedRef.current = false;
        closedByPopRef.current = true;
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (pushedRef.current && !closedByPopRef.current) {
        pushedRef.current = false;
        window.history.back();
      }
    };
  }, [isOpen]);
}
