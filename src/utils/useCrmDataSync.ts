import { useEffect } from 'react';

export function useCrmDataSync(onDataChanged: () => void) {
  useEffect(() => {
    const handler = () => onDataChanged();
    window.addEventListener('crm:data-changed', handler);
    return () => window.removeEventListener('crm:data-changed', handler);
  }, [onDataChanged]);
}
