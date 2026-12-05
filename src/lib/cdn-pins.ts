/**
 * Files we load from a CDN at run time, pinned by version in the URL. The service worker
 * (src/pages/sw.js.ts) keeps exactly these cache-first: the bytes never change and the 27 MB
 * onnxruntime wasm would otherwise depend on the browser's HTTP cache alone.
 * transformers.js asks onnxruntime-web for its wasm by version, so that prefix is listed without one.
 */
export const TRANSFORMERS_BASE = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/';
export const TRANSFORMERS_URL = `${TRANSFORMERS_BASE}dist/transformers.min.js`;
export const CDN_PINS = [TRANSFORMERS_BASE, 'https://cdn.jsdelivr.net/npm/onnxruntime-web@'];
