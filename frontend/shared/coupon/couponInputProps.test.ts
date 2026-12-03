import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCouponInputProps, normalizeCouponCode } from './couponInputProps.ts';

describe('couponInputProps IME composition & normalization', () => {
  it('sets mobile keyboard attributes that disable autocorrect and force character caps', () => {
    const props = buildCouponInputProps(() => {});
    assert.equal(props.type, 'text');
    assert.equal(props.autoComplete, 'off');
    assert.equal(props.autoCorrect, 'off');
    assert.equal(props.autoCapitalize, 'characters');
    assert.equal(props.spellCheck, false);
  });

  it('preserves raw typed characters during onChange so mobile IME composition cannot truncate prefixes', () => {
    const recorded: string[] = [];
    let clearedNotice = false;
    const props = buildCouponInputProps((v) => recorded.push(v), {
      stripInvalidChars: true,
      onAfterChange: () => {
        clearedNotice = true;
      },
    });

    // Simulate incremental Android Gboard typing of "gratispro"
    for (const partial of ['g', 'gr', 'gra', 'grat', 'grati', 'gratis', 'gratisp', 'gratispr', 'gratispro']) {
      props.onChange({ target: { value: partial } } as unknown as React.ChangeEvent<HTMLInputElement>);
    }

    assert.equal(recorded[recorded.length - 1], 'gratispro');
    assert.equal(clearedNotice, true);
  });

  it('normalizes to trimmed uppercase on compositionEnd and blur without altering valid GRATISPRO code', () => {
    const updates: string[] = [];
    const props = buildCouponInputProps((v) => updates.push(v));

    props.onCompositionEnd({ currentTarget: { value: 'gratispro' } } as unknown as React.CompositionEvent<HTMLInputElement>);
    props.onBlur({ currentTarget: { value: '  gratispro  ' } } as unknown as React.FocusEvent<HTMLInputElement>);

    assert.deepEqual(updates, ['GRATISPRO', 'GRATISPRO']);
    assert.equal(normalizeCouponCode(' gratis pro! ', true), 'GRATISPRO');
  });
});
