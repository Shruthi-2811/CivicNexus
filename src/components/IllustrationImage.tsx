import { useState } from 'react';
import { Landmark } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type IllustrationImageProps = {
  src: string;
  alt: string;
  className: string;
  fallbackIcon?: LucideIcon;
  priority?: boolean;
};

export default function IllustrationImage({
  src,
  alt,
  className,
  fallbackIcon: FallbackIcon = Landmark,
  priority = false,
}: IllustrationImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center overflow-hidden bg-gradient-to-br from-civic-50 via-sky-50 to-leaf-50 text-civic-600 ${className}`}
      >
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/80 shadow-sm">
          <FallbackIcon aria-hidden="true" className="h-10 w-10" />
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
