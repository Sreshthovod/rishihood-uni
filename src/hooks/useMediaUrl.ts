import { useEffect, useState } from 'react';
import { memoryRepository } from '../data/repo';

/** Temporary browser URL for a stored photo; released when the id changes or the component unmounts. */
export function useMediaUrl(mediaId: string | null | undefined): { url: string | null; status: 'none' | 'loading' | 'ready' | 'missing' } {
  const [state, setState] = useState<{ url: string | null; status: 'none' | 'loading' | 'ready' | 'missing' }>(
    { url: null, status: mediaId ? 'loading' : 'none' }
  );

  useEffect(() => {
    if (!mediaId) { setState({ url: null, status: 'none' }); return; }
    let url: string | null = null;
    let cancelled = false;
    setState({ url: null, status: 'loading' });
    memoryRepository.getMedia(mediaId).then(row => {
      if (cancelled) return;
      if (!row) { setState({ url: null, status: 'missing' }); return; }
      url = URL.createObjectURL(row.blob);
      setState({ url, status: 'ready' });
    }).catch(() => { if (!cancelled) setState({ url: null, status: 'missing' }); });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [mediaId]);

  return state;
}
