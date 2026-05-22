/**
 * Loader + type surface for the Microsoft-hosted Web Chat bundle.
 *
 * We do NOT bundle `botframework-webchat` from npm. It pulls in
 * RxJS 5's CommonJS internals and `microsoft-cognitiveservices-speech-sdk`,
 * which break Vite/Rollup builds and bloat the bundle. Microsoft's
 * CDN ships a single, pre-resolved JS file that exposes `window.WebChat`
 * with all the same APIs (`createDirectLine`, `createStore`,
 * `ReactWebChat`, `hooks`, etc.).
 *
 * This file owns:
 *   1. The CDN URL (versioned; bump in one place to roll across all
 *      app instances built from this template).
 *   2. The ambient type for `window.WebChat` (a deliberately loose
 *      surface — we only use what's typed here).
 *   3. `loadWebChat()` which resolves the global, awaiting the
 *      `<script>` tag injected from index.html.
 */

// Pin a specific WebChat version. Update this URL to bump WebChat across
// all instances built from this template (also update the SRI hash in
// index.html and the CSP entry in staticwebapp.config.json).
export const WEB_CHAT_CDN_URL =
  'https://cdn.botframework.com/botframework-webchat/4.18.0/webchat.js';

export interface DirectLineLike {
  end?: () => void;
}

export interface WebChatStore {
  dispatch: (action: { type: string; payload?: unknown }) => void;
}

export interface WebChatGlobal {
  ReactWebChat: React.ComponentType<Record<string, unknown>>;
  createDirectLine: (options: { token: string; domain?: string }) => DirectLineLike;
  createStore: (initialState: object, ...middleware: unknown[]) => WebChatStore;
  createStoreWithOptions?: (...args: unknown[]) => WebChatStore;
  hooks?: Record<string, unknown>;
}

declare global {
  interface Window {
    WebChat?: WebChatGlobal;
  }
}

let pending: Promise<WebChatGlobal> | null = null;

export function loadWebChat(): Promise<WebChatGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('WebChat can only load in a browser context.'));
  }
  if (window.WebChat) return Promise.resolve(window.WebChat);
  if (pending) return pending;

  pending = new Promise<WebChatGlobal>((resolvePromise, reject) => {
    // If the script tag was already inserted by index.html, wait for `load`.
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-webchat-cdn="${WEB_CHAT_CDN_URL}"]`
    );

    const onReady = () => {
      if (window.WebChat) resolvePromise(window.WebChat);
      else reject(new Error('WebChat script loaded but window.WebChat is undefined.'));
    };

    const onError = () => reject(new Error(`Failed to load Web Chat from ${WEB_CHAT_CDN_URL}`));

    if (existing) {
      if (existing.dataset.loaded === 'true') {
        onReady();
      } else {
        existing.addEventListener('load', onReady, { once: true });
        existing.addEventListener('error', onError, { once: true });
      }
      return;
    }

    const tag = document.createElement('script');
    tag.src = WEB_CHAT_CDN_URL;
    tag.async = true;
    tag.crossOrigin = 'anonymous';
    tag.dataset.webchatCdn = WEB_CHAT_CDN_URL;
    tag.addEventListener('load', () => {
      tag.dataset.loaded = 'true';
      onReady();
    });
    tag.addEventListener('error', onError);
    document.head.appendChild(tag);
  });

  return pending;
}
