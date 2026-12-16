import { Button, Input, ResponsiveSurface } from '@salon/ui';
import { Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import s from './detail.module.css';

export function ShareStudio({ name }: { name: string }) {
  const [url, setUrl] = useState('');
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Link copied.');
    } catch {
      setMessage('Select the link above and copy it manually.');
    }
  }
  return (
    <ResponsiveSurface
      title="Share studio"
      onOpenChange={(open) => {
        setMessage('');
        if (open) setUrl(window.location.href);
      }}
      trigger={
        <Button variant="outline" size="icon" type="button" aria-label="Share studio">
          <Share2 size={18} />
        </Button>
      }
    >
      <div className={s.share}>
        <h2>Share studio</h2>
        <p>{name}</p>
        <Input aria-label="Studio link" readOnly value={url} onFocus={(e) => e.target.select()} />
        <Button onClick={copy} type="button">
          <Copy size={17} />
          Copy link
        </Button>
        <div role="status">{message}</div>
      </div>
    </ResponsiveSurface>
  );
}
