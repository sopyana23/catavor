import { useEffect, useId, useState, type ComponentPropsWithoutRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import './passwordInput.css';

type PasswordInputProps = Omit<ComponentPropsWithoutRef<'input'>, 'type'> & {
  secretLabel?: string;
};

export function PasswordInput({
  id, style, disabled, secretLabel = 'kata sandi', ...props
}: PasswordInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const revealed = visible && !disabled;
  const Icon = revealed ? EyeOff : Eye;

  useEffect(() => {
    if (!visible) return;
    const mask = () => setVisible(false);
    document.addEventListener('visibilitychange', mask);
    return () => document.removeEventListener('visibilitychange', mask);
  }, [visible]);

  return (
    <span
      className="catavor-password"
      style={{ flex: style?.flex, maxWidth: style?.maxWidth, color: style?.color }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setVisible(false);
      }}
    >
      <input
        {...props}
        id={inputId}
        disabled={disabled}
        type={revealed ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        style={{ ...style, paddingRight: '3rem' }}
      />
      <button
        type="button"
        disabled={disabled}
        aria-controls={inputId}
        aria-label={`Tampilkan ${secretLabel}`}
        aria-pressed={revealed}
        title={`${revealed ? 'Sembunyikan' : 'Tampilkan'} ${secretLabel}`}
        onMouseDown={(event) => {
          // Keep the caret and mobile keyboard when the input already has focus.
          if (document.activeElement?.id === inputId) event.preventDefault();
        }}
        onClick={() => setVisible(!revealed)}
      >
        <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </span>
  );
}
