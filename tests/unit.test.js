import { describe, expect, it } from 'vitest';
import { extractHashtags } from '../src/data/communityPosts.js';
import { MARKETPLACE_PRODUCTS } from '../src/data/marketplace.js';
import { isTranslatableText } from '../src/services/translationService.js';
import enLocale from '../src/locales/en/translation.json' with { type: 'json' };
import hiLocale from '../src/locales/hi/translation.json' with { type: 'json' };
import mrLocale from '../src/locales/mr/translation.json' with { type: 'json' };

describe('Community & Data Utilities', () => {
  it('extractHashtags deduplicates and lowercases hashtags', () => {
    const tags = extractHashtags(
      'Trying #Wheat and #DripIrrigation with #wheat tips!'
    );
    expect(tags).toEqual(['#wheat', '#dripirrigation']);
  });

  it('extractHashtags handles empty or tagless text cleanly', () => {
    expect(extractHashtags('')).toEqual([]);
    expect(extractHashtags('No hashtags in this update')).toEqual([]);
  });

  it('marketplace catalog entries have valid prices and categories', () => {
    expect(MARKETPLACE_PRODUCTS.length).toBeGreaterThanOrEqual(8);
    for (const item of MARKETPLACE_PRODUCTS) {
      expect(item.name).toBeTruthy();
      expect(item.category).toBeTruthy();
      expect(item.price).toBeGreaterThan(0);
    }
  });
});

describe('Translation & Locale Integrity', () => {
  it('filters non-translatable strings and accepts normal UI labels', () => {
    expect(isTranslatableText('')).toBe(false);
    expect(isTranslatableText('a')).toBe(false);
    expect(isTranslatableText('12345')).toBe(false);
    expect(isTranslatableText('₹1,250')).toBe(false);
    expect(isTranslatableText('Organic NPK Fertilizer')).toBe(true);
  });

  it('keeps English, Hindi, and Marathi locale keys synchronized', () => {
    const enKeys = Object.keys(enLocale);
    const hiKeys = Object.keys(hiLocale);
    const mrKeys = Object.keys(mrLocale);

    expect(enKeys.length).toBeGreaterThan(40);
    expect(hiKeys).toEqual(enKeys);
    expect(mrKeys).toEqual(enKeys);

    for (const key of enKeys) {
      expect(enLocale[key]?.trim().length).toBeGreaterThan(0);
      expect(hiLocale[key]?.trim().length).toBeGreaterThan(0);
      expect(mrLocale[key]?.trim().length).toBeGreaterThan(0);
    }
  });
});
