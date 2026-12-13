import { useCallback, useEffect, useRef, useState } from 'react';
import { eventMatchesShortcut } from '../../shared/shortcuts';

interface DocumentPictureInPictureLike {
  requestWindow(options?: {
    width?: number;
    height?: number;
    disallowReturnToOpener?: boolean;
  }): Promise<Window>;
  window: Window | null;
}

type WindowWithPiP = Window & {
  documentPictureInPicture?: DocumentPictureInPictureLike;
};

interface PinnedChatWindowOptions {
  width: number;
  height: number;
  shortcut: string;
}

interface PinnedChatWindowState {
  supported: boolean;
  isOpen: boolean;
  notice: string | null;
  container: HTMLElement | null;
  open: () => Promise<void>;
  close: () => void;
  toggle: () => Promise<void>;
  clearNotice: () => void;
}

function isDocumentPiPSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const api = (window as WindowWithPiP).documentPictureInPicture;
  return Boolean(api && typeof api.requestWindow === 'function');
}

function copyRootTheme(target: Document) {
  const source = document.documentElement;
  target.documentElement.className = source.className;
  target.documentElement.lang = source.lang || 'en';
  target.documentElement.style.cssText = source.style.cssText;
}

function copyStylesheets(target: Document) {
  const styles = document.head.querySelectorAll<HTMLStyleElement | HTMLLinkElement>(
    'style, link[rel="stylesheet"]'
  );
  for (const node of styles) {
    target.head.appendChild(node.cloneNode(true));
  }
}

function prepareWindow(target: Window) {
  const doc = target.document;
  doc.title = 'Chummy Pinned Chat';
  copyStylesheets(doc);
  copyRootTheme(doc);
  doc.body.className = 'pinned-chat-body';
  doc.body.style.margin = '0';
  doc.body.style.background = 'transparent';
}

function syncInlineTheme(target: Document) {
  const source = document.documentElement.style;
  for (let i = 0; i < source.length; i += 1) {
    const name = source[i];
    target.documentElement.style.setProperty(name, source.getPropertyValue(name));
  }
  target.documentElement.style.colorScheme = getComputedStyle(document.documentElement).colorScheme;
}

const POPUP_FEATURES = (width: number, height: number) =>
  `popup=yes,width=${width},height=${height},resizable=yes,scrollbars=no`;

export function usePinnedChatWindow({
  width,
  height,
  shortcut
}: PinnedChatWindowOptions): PinnedChatWindowState {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const windowRef = useRef<Window | null>(null);
  const shortcutRef = useRef(shortcut);
  const supported = isDocumentPiPSupported();

  useEffect(() => {
    shortcutRef.current = shortcut;
  }, [shortcut]);

  const detach = useCallback(() => {
    windowRef.current = null;
    setContainer(null);
    setIsOpen(false);
  }, []);

  const close = useCallback(() => {
    const target = windowRef.current;
    windowRef.current = null;
    setContainer(null);
    setIsOpen(false);
    try {
      target?.close();
    } catch {
      // The window may already be closed by the browser UI.
    }
  }, []);

  const open = useCallback(async () => {
    if (windowRef.current) return;
    setNotice(null);

    try {
      let target: Window | null = null;
      const pipSupported = isDocumentPiPSupported();

      if (pipSupported) {
        const api = (window as WindowWithPiP).documentPictureInPicture;
        target = await api!.requestWindow({
          width,
          height,
          disallowReturnToOpener: false
        });
      } else {
        target = window.open('', 'chummyPinnedChat', POPUP_FEATURES(width, height));
      }

      if (!target) {
        setNotice('Pinned chat was blocked. Allow popups for Chummy and try again.');
        return;
      }

      prepareWindow(target);
      windowRef.current = target;
      setContainer(target.document.body);
      setIsOpen(true);

      target.addEventListener('pagehide', () => {
        if (windowRef.current === target) {
          detach();
        }
      });

      target.document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' || eventMatchesShortcut(event, shortcutRef.current)) {
          event.preventDefault();
          close();
        }
      });

      target.focus();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setNotice(`Could not open pinned chat: ${message}. Allow popups and try again.`);
    }
  }, [close, detach, height, width]);

  const toggle = useCallback(async () => {
    if (windowRef.current) {
      close();
      return;
    }
    await open();
  }, [close, open]);

  const clearNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    const target = windowRef.current;
    if (!target) return;
    try {
      target.resizeTo(width, height);
    } catch {
      // Some popup blockers disallow programmatic resize.
    }
  }, [width, height]);

  useEffect(() => {
    const target = windowRef.current;
    if (!target) return;
    syncInlineTheme(target.document);
  });

  useEffect(() => () => close(), [close]);

  return {
    supported,
    isOpen,
    notice,
    container,
    open,
    close,
    toggle,
    clearNotice
  };
}
