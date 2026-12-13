import { useEffect, useRef } from 'react';
import {
  getCachedTranslation,
  isTranslatableText,
  translateBatch,
} from '../services/translationService';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'SVG', 'TEXTAREA']);

function shouldSkipElement(el) {
  if (!el) return true;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest?.('[data-no-translate="true"]')) return true;
  return false;
}

function splitWhitespace(value) {
  const match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
  return {
    leading: match?.[1] || '',
    core: match?.[2] || '',
    trailing: match?.[3] || '',
  };
}

export function useDynamicPageTranslation(currentLang, { onStatusChange } = {}) {
  const originalTextMapRef = useRef(new WeakMap());
  const lastTranslatedMapRef = useRef(new WeakMap());
  const originalPlaceholderMapRef = useRef(new WeakMap());
  const isApplyingRef = useRef(false);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return undefined;

    let cancelled = false;
    const originalTextMap = originalTextMapRef.current;
    const lastTranslatedMap = lastTranslatedMapRef.current;
    const originalPlaceholderMap = originalPlaceholderMapRef.current;

    const collectTargets = () => {
      const textNodes = [];
      const placeholderEls = [];

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let current = walker.nextNode();
      while (current) {
        const parent = current.parentElement;
        if (parent && !shouldSkipElement(parent)) {
          const val = current.nodeValue || '';
          if (val.trim()) {
            const knownTranslated = lastTranslatedMap.get(current);
            if (!originalTextMap.has(current) || val !== knownTranslated) {
              originalTextMap.set(current, val);
            }
            textNodes.push(current);
          }
        }
        current = walker.nextNode();
      }

      root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach((el) => {
        if (shouldSkipElement(el)) return;
        const placeholder = el.getAttribute('placeholder') || '';
        if (!placeholder.trim()) return;
        if (!originalPlaceholderMap.has(el)) {
          originalPlaceholderMap.set(el, placeholder);
        }
        placeholderEls.push(el);
      });

      return { textNodes, placeholderEls };
    };

    const applyMapToDom = (textNodes, placeholderEls, dictMap) => {
      isApplyingRef.current = true;
      textNodes.forEach((node) => {
        const orig = originalTextMap.get(node) || '';
        const { leading, core, trailing } = splitWhitespace(orig);
        const translated = dictMap[core];
        if (translated) {
          const full = `${leading}${translated}${trailing}`;
          if (node.nodeValue !== full) {
            node.nodeValue = full;
          }
          lastTranslatedMap.set(node, full);
        }
      });

      placeholderEls.forEach((el) => {
        const orig = originalPlaceholderMap.get(el) || '';
        const translated = dictMap[orig.trim()];
        if (translated) {
          el.setAttribute('placeholder', translated);
        }
      });
      isApplyingRef.current = false;
    };

    const applyTranslation = async () => {
      const { textNodes, placeholderEls } = collectTargets();

      if (currentLang === 'en') {
        isApplyingRef.current = true;
        textNodes.forEach((node) => {
          const orig = originalTextMap.get(node);
          if (orig && node.nodeValue !== orig) {
            node.nodeValue = orig;
          }
          lastTranslatedMap.delete(node);
        });
        placeholderEls.forEach((el) => {
          const orig = originalPlaceholderMap.get(el);
          if (orig) el.setAttribute('placeholder', orig);
        });
        isApplyingRef.current = false;
        onStatusChange?.({ isTranslating: false, hasError: false });
        return;
      }

      // Pass 1: Synchronously apply all cached translations immediately (0ms latency).
      const cachedDict = {};
      const missingStrings = [];

      textNodes.forEach((node) => {
        const orig = originalTextMap.get(node) || '';
        const { core } = splitWhitespace(orig);
        if (!isTranslatableText(core)) return;
        const cached = getCachedTranslation(core, currentLang, 'en');
        if (cached) cachedDict[core] = cached;
        else missingStrings.push(core);
      });

      placeholderEls.forEach((el) => {
        const orig = (originalPlaceholderMap.get(el) || '').trim();
        if (!isTranslatableText(orig)) return;
        const cached = getCachedTranslation(orig, currentLang, 'en');
        if (cached) cachedDict[orig] = cached;
        else missingStrings.push(orig);
      });

      if (Object.keys(cachedDict).length > 0) {
        applyMapToDom(textNodes, placeholderEls, cachedDict);
      }

      if (missingStrings.length === 0) {
        onStatusChange?.({ isTranslating: false, hasError: false });
        return;
      }

      // Pass 2: Fetch remaining uncached strings in fast parallel multi-string batches.
      onStatusChange?.({ isTranslating: true, hasError: false });
      const { results, failedCount } = await translateBatch(missingStrings, currentLang, 'en');
      if (cancelled) return;

      const freshTargets = collectTargets();
      applyMapToDom(freshTargets.textNodes, freshTargets.placeholderEls, results);

      onStatusChange?.({
        isTranslating: false,
        hasError: failedCount > 0 && Object.keys(results).length === 0,
      });
    };

    const scheduleApply = () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = setTimeout(() => {
        if (!cancelled) applyTranslation();
      }, 25);
    };

    applyTranslation();

    const observer = new MutationObserver(() => {
      if (isApplyingRef.current) return;
      scheduleApply();
    });
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      cancelled = true;
      observer.disconnect();
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [currentLang, onStatusChange]);
}
