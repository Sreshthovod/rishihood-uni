import React from 'react';
import { useMediaUrl } from '../../hooks/useMediaUrl';

interface MediaImageProps {
  /** Stored photo id (preferred). */
  mediaId?: string | null;
  /** Legacy or demo image URL, used when there is no stored photo. */
  url?: string | null;
  alt: string;
  className?: string;
  /** Name used for the initials placeholder when there is no photo. */
  name?: string;
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || '?';

/** Shows a stored photo, a legacy URL, or a neutral initials placeholder. Never a stock photo. */
export const MediaImage: React.FC<MediaImageProps> = ({ mediaId, url, alt, className = '', name }) => {
  const stored = useMediaUrl(mediaId);
  const src = stored.url ?? (mediaId ? null : url || null);

  if (src) return <img src={src} alt={alt} className={className} />;
  return (
    <div role="img" aria-label={stored.status === 'missing' ? `${alt} (photo not found on this device)` : `${alt} (no photo)`}
      className={`${className} flex items-center justify-center bg-slate-200 text-slate-600 font-black`}>
      {stored.status === 'loading' ? '…' : initials(name ?? alt)}
    </div>
  );
};
