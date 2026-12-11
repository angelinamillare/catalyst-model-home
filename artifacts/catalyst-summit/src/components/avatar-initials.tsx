import { useState } from 'react';
import { initials, toneFor } from '@/lib/data';
import { cn } from '@/lib/utils';

const PHOTO_IDS = new Set(['vp_sponsor', 'samira', 'andre', 'tessa', 'chloe']);

export function InitialsAvatar({
  id,
  name,
  size = 'md',
  shape = 'rounded',
}: {
  id: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'card' | 'portrait';
  shape?: 'rounded' | 'circle';
}) {
  const [failed, setFailed] = useState(false);
  const sizeClass =
    size === 'portrait'
      ? 'w-full aspect-square text-3xl'
      : size === 'card'
        ? 'h-16 w-16 text-base'
        : size === 'lg'
          ? 'h-14 w-14 text-lg'
          : size === 'sm'
            ? 'h-8 w-8 text-xs'
            : 'h-11 w-11 text-sm';
  const radiusClass = shape === 'circle' ? 'rounded-full' : 'rounded-xl';

  if (PHOTO_IDS.has(id) && !failed) {
    return (
      <img
        src={`${import.meta.env.BASE_URL}images/team/${id}.png`}
        alt={name}
        data-testid={`avatar-${id}`}
        onError={() => setFailed(true)}
        className={cn(
          'shrink-0 object-cover object-top ring-1 ring-black/8 shadow-xs bg-muted',
          sizeClass,
          radiusClass,
        )}
      />
    );
  }

  return (
    <div
      data-testid={`avatar-${id}`}
      className={cn(
        'shrink-0 grid place-items-center font-bold ring-2 ring-white',
        sizeClass,
        radiusClass,
        toneFor(id),
      )}
    >
      {initials(name)}
    </div>
  );
}
