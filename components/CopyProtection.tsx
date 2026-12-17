'use client';

import { useEffect } from 'react';

/**
 * CopyProtection enforces anti-copy and anti-selection safeguards
 * across the application so unauthorized text/data copying is prevented,
 * while still permitting legitimate user typing inside form inputs & textareas.
 */
export default function CopyProtection() {
  useEffect(() => {
    // Prevent right-click context menu (which provides Copy, Select All, Inspect)
    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      e.preventDefault();
    };

    // Prevent copy event
    const handleCopy = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      e.preventDefault();
      if (e.clipboardData) {
        e.clipboardData.clearData();
      }
    };

    // Prevent cut event
    const handleCut = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      e.preventDefault();
    };

    // Prevent keyboard copy & selection shortcuts outside inputs
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA'));

      const isModifier = e.ctrlKey || e.metaKey;
      if (!isModifier) return;

      const key = e.key.toLowerCase();

      // Block Ctrl+U (view source) or Ctrl+S (save page)
      if (key === 'u' || (key === 's' && !isInput)) {
        e.preventDefault();
        return;
      }

      // Block Ctrl+C (copy) or Ctrl+X (cut) outside inputs
      if ((key === 'c' || key === 'x') && !isInput) {
        e.preventDefault();
        return;
      }

      // Block Ctrl+A (select all) outside inputs
      if (key === 'a' && !isInput) {
        e.preventDefault();
      }
    };

    // Prevent dragging text or imagery
    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      e.preventDefault();
    };

    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCut);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('dragstart', handleDragStart);

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('dragstart', handleDragStart);
    };
  }, []);

  return null;
}
