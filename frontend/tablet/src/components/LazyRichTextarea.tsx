import React from 'react';
import type { RichTextareaProps } from './RichTextarea';

export type { RichTextareaProps };

const RichTextareaChunk = React.lazy(() =>
  import('./RichTextarea').then((m) => ({ default: m.RichTextarea }))
);

export const LazyRichTextarea: React.FC<RichTextareaProps> = (props) => {
  const fallback = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', width: '100%' }}>
      {props.label && (
        <label style={{ fontSize: '0.82rem', fontWeight: 700 }}>
          {props.label}
          {props.required ? ' *' : ''}
        </label>
      )}
      <textarea
        readOnly
        value={props.value || ''}
        rows={props.rows || 4}
        placeholder={props.placeholder || 'Memuat editor teks...'}
        className={props.className}
        style={{
          width: '100%',
          minHeight: props.minHeight || '120px',
          borderRadius: '0.65rem',
          padding: '0.75rem',
          opacity: 0.7,
          boxSizing: 'border-box',
          ...props.style
        }}
      />
    </div>
  );

  return (
    <React.Suspense fallback={fallback}>
      <RichTextareaChunk {...props} />
    </React.Suspense>
  );
};
