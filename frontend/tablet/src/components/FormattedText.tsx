import React, { useState } from 'react';
import { Check, ExternalLink, MousePointer } from 'lucide-react';
import { decodeHtmlEntities } from '../../../shared/text/htmlEntities';
import { checkUrlSecurity } from '../utils/urlSecurity';
import { ExternalLinkWarningModal, type ExternalLinkWarningModalProps } from './ExternalLinkWarningModal';

export { ExternalLinkWarningModal };
export type { ExternalLinkWarningModalProps };

export interface FormattedTextProps {
  text?: string;
  style?: React.CSSProperties;
  className?: string;
  onNavigate?: (path: string) => void;
  showExternalWarning?: boolean;
  theme?: any;
  isDark?: boolean;
}

export const FormattedText: React.FC<FormattedTextProps> = ({
  text,
  style,
  className,
  onNavigate,
  showExternalWarning = true,
  theme,
  isDark = false
}) => {
  const [externalUrlToPrompt, setExternalUrlToPrompt] = useState<string | null>(null);

  if (!text) return null;

  const normalizedText = decodeHtmlEntities(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalizedText.split('\n');
  const elements: React.ReactNode[] = [];
  let currentList: { type: 'ul' | 'ol'; items: string[] } | null = null;

  const handleLinkClick = (rawUrl: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const sec = checkUrlSecurity(rawUrl);
    if (!sec.isSafe || sec.sanitizedUrl === '#') return;

    if (sec.isExternal) {
      if (showExternalWarning && sec.requiresWarning) {
        setExternalUrlToPrompt(sec.sanitizedUrl);
      } else {
        const newWin = window.open(sec.sanitizedUrl, '_blank', 'noopener,noreferrer');
        if (newWin) newWin.opener = null;
      }
    } else {
      if (onNavigate) {
        onNavigate(sec.sanitizedUrl);
      } else {
        // Safe internal push / location change
        if (sec.sanitizedUrl.startsWith('/')) {
          window.history.pushState({}, '', sec.sanitizedUrl);
          window.dispatchEvent(new PopStateEvent('popstate'));
        } else {
          window.location.href = sec.sanitizedUrl;
        }
      }
    }
  };

  const renderButton = (
    label: string,
    rawUrl: string,
    variant: string = 'primary',
    key: string | number,
    isBlock: boolean = false,
    size: string = 'md'
  ) => {
    const sec = checkUrlSecurity(rawUrl);
    if (!sec.isSafe || sec.sanitizedUrl === '#') return null;

    let bg = 'linear-gradient(135deg, var(--primary, #1e3a8a) 0%, var(--primary-hover, #172554) 100%)';
    let textColor = '#ffffff';
    let borderColor = 'transparent';
    let shadow = '0 2px 8px var(--primary-glow, rgba(30, 58, 138, 0.3))';

    if (variant === 'amber' || variant === 'warning') {
      bg = 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)';
      textColor = '#000000';
      shadow = '0 2px 8px rgba(245, 158, 11, 0.3)';
    } else if (variant === 'emerald' || variant === 'success') {
      bg = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
      textColor = '#ffffff';
      shadow = '0 2px 8px rgba(16, 185, 129, 0.3)';
    } else if (variant === 'outline') {
      bg = 'var(--primary-glow, rgba(30, 58, 138, 0.08))';
      textColor = 'var(--primary, #1e3a8a)';
      borderColor = 'var(--primary, #1e3a8a)';
      shadow = 'none';
    } else if (variant === 'danger') {
      bg = 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)';
      textColor = '#ffffff';
      shadow = '0 2px 8px rgba(239, 68, 68, 0.3)';
    }

    // Size tokens
    let padding = isBlock ? '0.65rem 1.25rem' : '0.28rem 0.65rem';
    let fontSize = isBlock ? '0.82rem' : '0.74rem';
    let borderRadius = '0.65rem';
    let iconSize = isBlock ? 13 : 11;
    let gap = '0.35rem';

    if (size === 'sm') {
      padding = isBlock ? '0.45rem 0.95rem' : '0.2rem 0.5rem';
      fontSize = isBlock ? '0.74rem' : '0.68rem';
      borderRadius = '0.45rem';
      iconSize = isBlock ? 11 : 10;
      gap = '0.25rem';
    } else if (size === 'lg') {
      padding = isBlock ? '0.85rem 1.65rem' : '0.42rem 0.95rem';
      fontSize = isBlock ? '0.94rem' : '0.85rem';
      borderRadius = '0.75rem';
      iconSize = isBlock ? 15 : 13;
      gap = '0.45rem';
    } else if (size === 'xl') {
      padding = isBlock ? '1.05rem 2.15rem' : '0.58rem 1.25rem';
      fontSize = isBlock ? '1.08rem' : '0.96rem';
      borderRadius = '0.85rem';
      iconSize = isBlock ? 18 : 15;
      gap = '0.55rem';
    }

    const buttonElement = (
      <button
        key={key}
        type="button"
        onClick={(e) => handleLinkClick(sec.sanitizedUrl, e)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap,
          padding,
          borderRadius,
          background: bg,
          color: textColor,
          border: `1px solid ${borderColor}`,
          fontSize,
          fontWeight: 800,
          cursor: 'pointer',
          boxShadow: shadow,
          textDecoration: 'none',
          verticalAlign: 'middle',
          margin: isBlock ? '0.45rem 0' : '0 0.2rem',
          transition: 'transform 0.15s ease, filter 0.15s ease'
        }}
        onMouseEnter={(e) => { e.currentTarget.style.filter = 'brightness(1.08)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.filter = 'none'; }}
      >
        <span>{label}</span>
        {sec.isExternal ? <ExternalLink size={iconSize} /> : <MousePointer size={iconSize} />}
      </button>
    );

    if (isBlock) {
      return (
        <div key={`blk-${key}`} style={{ display: 'flex', justifyContent: 'flex-start', margin: '0.45rem 0' }}>
          {buttonElement}
        </div>
      );
    }

    return buttonElement;
  };

  const renderInlineMarkdown = (str: string): React.ReactNode => {
    if (!str) return null;
    const cleanStr = str
      .replace(/^>+\s*/gm, '')
      .replace(/(\s)--+(\s)/g, '$1—$2');
    const sanitize = (t: string) => t.replace(/\*\*/g, '').replace(/^>+\s*/gm, '').replace(/---+/g, '');
    const parts: React.ReactNode[] = [];
    let idx = 0;
    // Regex matches:
    // 1. [button:Label|url|variant] or [cta:Label|url|variant]
    // 2. [Link Text](url)
    // 3. Bare URL (https://... or www....)
    // 4. **bold** or __bold__
    // 5. *italic* or _italic_
    // 6. `code`
    const regex = /(\[button:([^|\]]+)\|([^|\]]+)(?:\|([^|\]]+))?(?:\|([^\]]+))?\]|\[cta:([^|\]]+)\|([^|\]]+)(?:\|([^|\]]+))?(?:\|([^\]]+))?\]|\[([^\]]+)\]\(([^)]+)\)|((?:https?:\/\/|www\.)[^\s<]+)|\*\*\*[^*]+?\*\*\*|\*\*([^*]+?)\*\*|\*([^*]+?)\*|__([^_]+?)__|_(.*?)_|`([^`]+?)`)/g;
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(cleanStr)) !== null) {
      if (match.index > lastIndex) {
        const raw = sanitize(cleanStr.substring(lastIndex, match.index));
        if (raw) parts.push(raw);
      }

      // 1. CTA Button Syntax
      if (match[1].startsWith('***')) {
        parts.push(<strong key={`bi-${idx++}`}><em>{sanitize(match[1].slice(3, -3))}</em></strong>);
      } else if (match[2] !== undefined && match[3] !== undefined) {
        const btnLabel = match[2];
        const btnUrl = match[3];
        const btnVariant = match[4] || 'primary';
        const btnSize = match[5] || 'md';
        parts.push(renderButton(btnLabel, btnUrl, btnVariant, `btn-${idx++}`, false, btnSize));
      } else if (match[6] !== undefined && match[7] !== undefined) {
        const btnLabel = match[6];
        const btnUrl = match[7];
        const btnVariant = match[8] || 'primary';
        const btnSize = match[9] || 'md';
        parts.push(renderButton(btnLabel, btnUrl, btnVariant, `cta-${idx++}`, false, btnSize));
      }
      // 2. Markdown Link [Text](URL)
      else if (match[10] !== undefined && match[11] !== undefined) {
        const linkText = match[10];
        const rawUrl = match[11];
        const sec = checkUrlSecurity(rawUrl);

        if (sec.isSafe && sec.sanitizedUrl !== '#') {
          parts.push(
            <a
              key={`lnk-${idx++}`}
              href={sec.sanitizedUrl}
              target={sec.isExternal ? '_blank' : undefined}
              rel={sec.isExternal ? 'noopener noreferrer' : undefined}
              onClick={(e) => handleLinkClick(sec.sanitizedUrl, e)}
              style={{
                color: 'var(--primary-strong, var(--primary, #1e3a8a))',
                textDecoration: 'underline',
                textUnderlineOffset: '3px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: '44px',
                gap: '0.18rem',
                cursor: 'pointer'
              }}
            >
              <span>{linkText}</span>
              {sec.isExternal && <ExternalLink size={11} style={{ flexShrink: 0 }} />}
            </a>
          );
        } else {
          parts.push(<span key={`unsafe-${idx++}`} style={{ color: 'inherit' }}>{linkText}</span>);
        }
      }
      // 3. Bare URL Auto-Link
      else if (match[12] !== undefined) {
        const rawUrl = match[12];
        const sec = checkUrlSecurity(rawUrl);

        if (sec.isSafe && sec.sanitizedUrl !== '#') {
          parts.push(
            <a
              key={`bare-lnk-${idx++}`}
              href={sec.sanitizedUrl}
              target={sec.isExternal ? '_blank' : undefined}
              rel={sec.isExternal ? 'noopener noreferrer' : undefined}
              onClick={(e) => handleLinkClick(sec.sanitizedUrl, e)}
              style={{
                color: 'var(--primary-strong, var(--primary, #1e3a8a))',
                textDecoration: 'underline',
                textUnderlineOffset: '3px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                minHeight: '44px',
                gap: '0.18rem',
                cursor: 'pointer'
              }}
            >
              <span>{rawUrl}</span>
              {sec.isExternal && <ExternalLink size={11} style={{ flexShrink: 0 }} />}
            </a>
          );
        } else {
          parts.push(<span key={`unsafe-bare-${idx++}`} style={{ color: 'inherit' }}>{rawUrl}</span>);
        }
      }
      // 4. Bold
      else if (match[13] !== undefined) {
        parts.push(<strong key={`b-${idx++}`} style={{ fontWeight: 700, color: 'inherit' }}>{sanitize(match[13])}</strong>);
      } else if (match[15] !== undefined) {
        parts.push(<strong key={`b2-${idx++}`} style={{ fontWeight: 700, color: 'inherit' }}>{sanitize(match[15])}</strong>);
      }
      // 5. Italic
      else if (match[14] !== undefined) {
        parts.push(<em key={`i-${idx++}`}>{sanitize(match[14])}</em>);
      } else if (match[16] !== undefined) {
        parts.push(<em key={`i2-${idx++}`}>{sanitize(match[16])}</em>);
      }
      // 6. Code
      else if (match[17] !== undefined) {
        parts.push(
          <code key={`c-${idx++}`} style={{ backgroundColor: 'var(--primary-glow, rgba(30, 58, 138, 0.12))', padding: '0.1rem 0.35rem', borderRadius: '4px', fontSize: '0.9em', color: 'var(--primary, #1e3a8a)' }}>
            {match[17]}
          </code>
        );
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < cleanStr.length) {
      const rawTail = sanitize(cleanStr.substring(lastIndex));
      if (rawTail) parts.push(rawTail);
    }
    return parts.length > 0 ? parts : sanitize(cleanStr);
  };

  const renderListBlock = (
    list: { type: 'ul' | 'ol'; items: string[] },
    key: number
  ): React.ReactNode => {
    const isUl = list.type === 'ul';
    return isUl ? (
      <ul key={`list-${key}`} style={{ paddingLeft: '1.25rem', margin: '0.35rem 0 0.5rem 0', listStyleType: 'disc' }}>
        {list.items.map((item, i) => (
          <li key={i} style={{ marginBottom: '0.2rem' }}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>
    ) : (
      <ol key={`list-${key}`} style={{ paddingLeft: '1.25rem', margin: '0.35rem 0 0.5rem 0' }}>
        {list.items.map((item, i) => (
          <li key={i} style={{ marginBottom: '0.2rem' }}>{renderInlineMarkdown(item)}</li>
        ))}
      </ol>
    );
  };

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const trimmed = line.trim();

    // Check if line is a standalone block CTA button
    const blockButtonMatch = trimmed.match(/^\[(button|cta):([^|\]]+)\|([^|\]]+)(?:\|([^|\]]+))?(?:\|([^\]]+))?\]$/);
    if (blockButtonMatch) {
      if (currentList) {
        elements.push(renderListBlock(currentList, lineIdx));
        currentList = null;
      }
      const btnLabel = blockButtonMatch[2];
      const btnUrl = blockButtonMatch[3];
      const btnVariant = blockButtonMatch[4] || 'primary';
      const btnSize = blockButtonMatch[5] || 'md';
      elements.push(renderButton(btnLabel, btnUrl, btnVariant, `blk-btn-${lineIdx}`, true, btnSize));
      continue;
    }

    if (trimmed.startsWith('- [x] ') || trimmed.startsWith('- [ ] ') || trimmed.startsWith('[x] ') || trimmed.startsWith('[ ] ')) {
      const isChecked = trimmed.includes('[x]') || trimmed.includes('[X]');
      const itemText = trimmed.replace(/^[-*•]?\s*\[[ xX]\]\s+/, '');
      if (currentList) {
        elements.push(renderListBlock(currentList, lineIdx));
        currentList = null;
      }
      elements.push(
        <div key={`check-${lineIdx}`} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', margin: '0.18rem 0', paddingLeft: '0.15rem' }}>
          <span style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '14px',
            height: '14px',
            borderRadius: '3px',
            border: isChecked ? 'none' : '1.5px solid var(--border-hover, #cbd5e1)',
            backgroundColor: isChecked ? 'var(--primary, #1e3a8a)' : 'transparent',
            color: '#ffffff',
            fontSize: '9px',
            flexShrink: 0
          }}>
            {isChecked && <Check size={10} strokeWidth={3} />}
          </span>
          <span style={{ fontSize: 'inherit', color: isChecked ? 'var(--text-muted)' : 'inherit', textDecoration: isChecked ? 'line-through' : 'none' }}>
            {renderInlineMarkdown(itemText)}
          </span>
        </div>
      );
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ') || trimmed.startsWith('• ') || trimmed.startsWith('-- ')) {
      const itemText = trimmed.replace(/^(--|[-*•])\s+/, '');
      if (currentList && currentList.type !== 'ul') {
        elements.push(renderListBlock(currentList, lineIdx));
        currentList = null;
      }
      if (!currentList) currentList = { type: 'ul', items: [] };
      currentList.items.push(itemText);
    } else if (/^\d+\.\s+/.test(trimmed)) {
      const itemText = trimmed.replace(/^\d+\.\s+/, '');
      if (currentList && currentList.type !== 'ol') {
        elements.push(renderListBlock(currentList, lineIdx));
        currentList = null;
      }
      if (!currentList) currentList = { type: 'ol', items: [] };
      currentList.items.push(itemText);
    } else {
      if (currentList) {
        elements.push(renderListBlock(currentList, lineIdx));
        currentList = null;
      }

      if (trimmed === '') {
        elements.push(<div key={`br-${lineIdx}`} style={{ height: '0.4rem' }} />);
      } else if (/^[-*_]{2,}$/.test(trimmed)) {
        elements.push(<hr key={`hr-${lineIdx}`} style={{ border: 'none', borderTop: '1px solid var(--border-light, #e2e8f0)', margin: '0.85rem 0' }} />);
      } else if (trimmed.startsWith('>')) {
        const quoteText = trimmed.replace(/^>+\s*/, '');
        elements.push(
          <blockquote key={`bq-${lineIdx}`} style={{
            margin: '0.5rem 0',
            padding: '0.6rem 0.9rem',
            borderRadius: '0.55rem',
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            borderLeft: '3px solid var(--primary, #1e3a8a)',
            color: 'var(--text-secondary, #94a3b8)',
            fontStyle: 'italic',
            fontSize: '0.88rem'
          }}>
            {renderInlineMarkdown(quoteText)}
          </blockquote>
        );
      } else if (trimmed.startsWith('#### ')) {
        elements.push(
          <h5 key={`h4-${lineIdx}`} style={{ fontSize: '0.88rem', fontWeight: 800, margin: '0.45rem 0 0.15rem 0', color: 'inherit' }}>
            {renderInlineMarkdown(trimmed.replace('#### ', ''))}
          </h5>
        );
      } else if (trimmed.startsWith('### ')) {
        elements.push(
          <h4 key={`h3-${lineIdx}`} style={{ fontSize: '0.95rem', fontWeight: 800, margin: '0.5rem 0 0.2rem 0', color: 'inherit' }}>
            {renderInlineMarkdown(trimmed.replace('### ', ''))}
          </h4>
        );
      } else if (trimmed.startsWith('## ')) {
        elements.push(
          <h3 key={`h2-${lineIdx}`} style={{ fontSize: '1.05rem', fontWeight: 800, margin: '0.6rem 0 0.25rem 0', color: 'inherit' }}>
            {renderInlineMarkdown(trimmed.replace('## ', ''))}
          </h3>
        );
      } else if (trimmed.startsWith('# ')) {
        elements.push(
          <h2 key={`h1-${lineIdx}`} style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0.7rem 0 0.3rem 0', color: 'inherit' }}>
            {renderInlineMarkdown(trimmed.replace('# ', ''))}
          </h2>
        );
      } else {
        elements.push(
          <p key={`p-${lineIdx}`} style={{ margin: '0 0 0.35rem 0', lineHeight: 1.6 }}>
            {renderInlineMarkdown(line)}
          </p>
        );
      }
    }
  }

  if (currentList) {
    elements.push(renderListBlock(currentList, lines.length));
    currentList = null;
  }

  return (
    <>
      <div className={className} style={{ wordBreak: 'break-word', ...style }}>
        {elements}
      </div>

      {/* External Link Safety Prompt */}
      {externalUrlToPrompt && (
        <ExternalLinkWarningModal
          url={externalUrlToPrompt}
          onClose={() => setExternalUrlToPrompt(null)}
          theme={theme}
          isDark={isDark}
        />
      )}
    </>
  );
};
