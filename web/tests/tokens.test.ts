import { describe, expect, it } from 'vitest';
import tailwindConfig from '../tailwind.config';

describe('Web Design Tokens', () => {
  it('menyertakan font Plus Jakarta Sans dan warna wajib', () => {
    const colors = tailwindConfig.theme?.extend?.colors as Record<string, unknown>;
    const fontFamily = tailwindConfig.theme?.extend?.fontFamily as Record<string, string[]>;

    expect(fontFamily.sans).toContain('"Plus Jakarta Sans"');
    expect(colors.primary).toBeDefined();
    expect(colors.secondary).toBeDefined();
    expect(colors.urgency).toBeDefined();
  });
});
