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

type WindowWithPinReveal = Window & {
  chummyPinReveal?: () => void;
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
  open: () => Promise<void>;
  close: () => void;
  toggle: () => Promise<void>;
  find: () => Promise<void>;
  clearNotice: () => void;
  resize: (width: number, height: number) => void;
}

function isDocumentPiPSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const api = (window as WindowWithPiP).documentPictureInPicture;
  return Boolean(api && typeof api.requestWindow === 'function');
}

const POPUP_FEATURES = (width: number, height: number) =>
  `popup=yes,width=${width},height=${height},resizable=yes,scrollbars=no`;

/**
 * Opens the standalone /pin page in Document Picture-in-Picture (through a
 * same-origin iframe) or a classic popup. /pin loads its own CSS and
 * WebSocket connection, so no stylesheets or React trees cross documents.
 */
export function usePinnedChatWindow({
  width,
  height,
  shortcut
}: PinnedChatWindowOptions): PinnedChatWindowState {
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
    setIsOpen(false);
  }, []);

  const close = useCallback(() => {
    const target = windowRef.current;
    windowRef.current = null;
    setIsOpen(false);
    try {
      target?.close();
    } catch {
      // The window may already be closed by the browser UI.
    }
  }, []);

  const revealWindow = useCallback((target: Window) => {
    try {
      target.focus();
    } catch {
      // Focus can be rejected when the popup is closing.
    }
    try {
      const direct = target as WindowWithPinReveal;
      if (typeof direct.chummyPinReveal === 'function') {
        direct.chummyPinReveal();
        return;
      }
    } catch {
      // Cross-window access can be denied if the popup navigated away.
    }
    try {
      const frame = target.document?.querySelector('iframe');
      const frameWindow = frame?.contentWindow as WindowWithPinReveal | null;
      if (!frameWindow) return;
      if (typeof frameWindow.chummyPinReveal === 'function') {
        frameWindow.chummyPinReveal();
      } else {
        frameWindow.postMessage({ type: 'chummy_pin_reveal' }, window.location.origin);
      }
    } catch {
      // Cross-window access can be denied if the iframe navigated away.
    }
  }, []);

  const open = useCallback(async (reveal = false) => {
    if (windowRef.current) return;
    setNotice(null);

    try {
      const pinUrl = reveal ? '/pin?shell=browser&reveal=1' : '/pin?shell=browser';
      let target: Window | null = null;
      if (isDocumentPiPSupported()) {
        const api = (window as WindowWithPiP).documentPictureInPicture;
        target = await api!.requestWindow({
          width,
          height,
          disallowReturnToOpener: false
        });
        if (target) {
          const doc = target.document;
          doc.title = 'Chummy Pinned Chat';
          doc.documentElement.lang = document.documentElement.lang || 'en';
          doc.documentElement.style.colorScheme = 'dark';
          doc.body.textContent = '';
          doc.body.style.cssText =
            'margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent;';

          const iframe = doc.createElement('iframe');
          iframe.src = pinUrl;
          iframe.title = 'Chummy Pinned Chat';
          iframe.style.cssText =
            'position:fixed;inset:0;width:100%;height:100%;border:0;display:block;background:transparent;';
          iframe.addEventListener('load', () => {
            try {
              const childWindow = iframe.contentWindow;
              if (!childWindow) return;
              childWindow.addEventListener('keydown', (event: KeyboardEvent) => {
                if (
                  event.key === 'Escape' ||
                  eventMatchesShortcut(event, shortcutRef.current)
                ) {
                  event.preventDefault();
                  close();
                }
              });
              if (reveal) revealWindow(target!);
            } catch {
              // Cross-window access can be denied if the iframe navigated away.
            }
          });
          doc.body.appendChild(iframe);
        }
      } else {
        target = window.open(
          pinUrl,
          'chummyPinnedChat',
          POPUP_FEATURES(width, height)
        );
      }

      if (!target) {
        setNotice('Pinned chat was blocked. Allow popups for Chummy and try again.');
        return;
      }

      windowRef.current = target;
      setIsOpen(true);
      target.addEventListener('pagehide', () => {
        if (windowRef.current === target) {
          detach();
        }
      });
      target.focus();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      setNotice(`Could not open pinned chat: ${message}. Allow popups and try again.`);
    }
  }, [close, detach, height, revealWindow, width]);

  const toggle = useCallback(async () => {
    if (windowRef.current) {
      close();
      return;
    }
    await open();
  }, [close, open]);

  const find = useCallback(async () => {
    const target = windowRef.current;
    if (target && !target.closed) {
      revealWindow(target);
      return;
    }
    windowRef.current = null;
    setIsOpen(false);
    await open(true);
  }, [open, revealWindow]);

  const clearNotice = useCallback(() => setNotice(null), []);

  const resize = useCallback((nextWidth: number, nextHeight: number) => {
    const target = windowRef.current;
    if (!target) return;
    try {
      target.resizeTo(nextWidth, nextHeight);
    } catch {
      // Some browsers ignore programmatic resize without a user gesture.
    }
  }, []);

  useEffect(() => {
    resize(width, height);
  }, [width, height, resize]);

  useEffect(() => {
    function handlePinCloseMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.data && event.data.type === 'chummy_pin_close') {
        close();
      }
    }
    window.addEventListener('message', handlePinCloseMessage);
    return () => window.removeEventListener('message', handlePinCloseMessage);
  }, [close]);

  useEffect(() => () => close(), [close]);

  return {
    supported,
    isOpen,
    notice,
    open,
    close,
    toggle,
    find,
    clearNotice,
    resize
  };
}
