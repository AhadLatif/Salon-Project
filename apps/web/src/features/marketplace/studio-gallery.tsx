import { ResponsiveSurface } from '@salon/ui';
import { Expand } from 'lucide-react';
import Image from 'next/image';
import type { Studio } from './catalogue';
import s from './detail.module.css';

export function StudioGallery({ studio }: { studio: Studio }) {
  const photos = [
    { src: studio.image, label: studio.name },
    { src: studio.treatment, label: studio.services[0] },
  ];
  return (
    <div className={s.gallery}>
      {photos.map(({ src, label }, index) => (
        <ResponsiveSurface
          key={src}
          wide
          title={label}
          trigger={
            <button className={s.photo} type="button" aria-label={`Enlarge photo of ${label}`}>
              <Image
                src={src}
                fill
                alt=""
                priority={index === 0}
                sizes={
                  index === 0 ? '(max-width:743px) 92vw, 55vw' : '(max-width:743px) 92vw, 36vw'
                }
              />
              <span>
                <Expand size={16} />
              </span>
            </button>
          }
        >
          <div className={s.zoom}>
            <Image fill src={src} alt={label} sizes="(max-width: 940px) 100vw, 940px" />
          </div>
        </ResponsiveSurface>
      ))}
    </div>
  );
}
