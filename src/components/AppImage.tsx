import React, { useEffect, useState } from 'react';
import { getSavedAuthToken } from '../services/api';

const imageCache = new Map<string, string>();

interface AppImageProps {
  src?: string | null;
  alt: string;
  className?: string;
}

export const AppImage: React.FC<AppImageProps> = ({ src, alt, className = '' }) => {
  const isGasImage = Boolean(src && src.includes('action=image'));
  const cached = src && isGasImage ? imageCache.get(src) : undefined;

  const [resolvedSrc, setResolvedSrc] = useState<string | null>(
    !src ? null : isGasImage ? cached ?? null : src
  );
  const [loading, setLoading] = useState<boolean>(Boolean(isGasImage && !cached));
  const [failed, setFailed] = useState<boolean>(false);

  useEffect(() => {
    if (!src) {
      setResolvedSrc(null);
      setLoading(false);
      setFailed(false);
      return;
    }

    if (!isGasImage) {
      setResolvedSrc(src);
      setLoading(false);
      setFailed(false);
      return;
    }

    const hit = imageCache.get(src);
    if (hit) {
      setResolvedSrc(hit);
      setLoading(false);
      setFailed(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setFailed(false);

    const token = getSavedAuthToken() ?? '';
    const sep = src.includes('?') ? '&' : '?';
    const url = token ? `${src}${sep}token=${encodeURIComponent(token)}` : src;

    fetch(url)
      .then((res) => res.json())
      .then((json: { ok?: boolean; mimeType?: string; base64?: string }) => {
        if (cancelled) return;
        if (json.ok && json.base64) {
          const dataUrl = `data:${json.mimeType || 'image/jpeg'};base64,${json.base64}`;
          imageCache.set(src, dataUrl);
          setResolvedSrc(dataUrl);
          setLoading(false);
        } else {
          setFailed(true);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [src, isGasImage]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-surface-container-high text-neutral-50 ${className}`}
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          {failed ? 'broken_image' : 'image'}
        </span>
      </div>
    );
  }

  if (loading || !resolvedSrc) {
    return (
      <div
        aria-label={`Memuat ${alt}`}
        className={`animate-pulse bg-surface-container-high ${className}`}
      />
    );
  }

  return <img src={resolvedSrc} alt={alt} className={className} />;
};
