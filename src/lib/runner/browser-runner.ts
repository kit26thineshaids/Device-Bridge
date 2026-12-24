"use client";

export type RunnableLanguage = "javascript" | "python";

export interface BrowserRunResult {
  language: RunnableLanguage;
  engine: "web-worker-sandbox" | "pyodide-wasm";
  stdout: string;
  stderr: string;
  durationMs: number;
  timedOut: boolean;
  error: string | null;
}

export function isBrowserRunnableLanguage(lang: string): lang is RunnableLanguage {
  return lang === "javascript" || lang === "python";
}

export function compareRunnerOutput(actual: string, expected: string): boolean {
  const norm = (s: string) =>
    s
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.trim())
      .join("\n")
      .trim();

  const a = norm(actual);
  const e = norm(expected);
  if (!e) return false;
  if (e === "(nothing logged)" || e === "(nothing printed)") {
    return a === "";
  }
  return a === e;
}

export function buildProgramWithPatchedLine(
  codeLines: string[],
  bugLineOneIndexed: number,
  replacementLine: string
): string {
  return codeLines
    .map((line, idx) => (idx + 1 === bugLineOneIndexed ? replacementLine : line))
    .join("\n");
}

export function extractFunctionName(code: string, language: RunnableLanguage): string | null {
  if (language === "python") {
    const match = code.match(/^\s*def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/m);
    return match?.[1] ?? null;
  }
  const match = code.match(
    /(?:function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(|(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>)/
  );
  return match?.[1] ?? match?.[2] ?? null;
}

/**
 * Append a quick sample-test call for Solve Bridge functions when the student
 * hasn't already added print()/console.log().
 */
export function appendSampleTestRunner(
  code: string,
  language: RunnableLanguage,
  sampleInput?: string
): string {
  if (!sampleInput) return code;
  const hasPrint =
    language === "python"
      ? /\bprint\s*\(/.test(code)
      : /\bconsole\.log\s*\(/.test(code);
  if (hasPrint) return code;

  const fnName = extractFunctionName(code, language);
  if (!fnName) return code;

  // Parse simple inputs like "nums = [1, 2, 3], target = 5" or "n = 6, maxStep = 3"
  const arrayMatch = sampleInput.match(/nums\s*=\s*(\[[^\]]*\])/i);
  const targetMatch = sampleInput.match(/(?:target|k)\s*=\s*(-?\d+)/i);
  const nMatch = sampleInput.match(/\bn\s*=\s*(-?\d+)/i);

  let args = "";
  if (arrayMatch && targetMatch) {
    args = `${arrayMatch[1]}, ${targetMatch[1]}`;
  } else if (arrayMatch) {
    args = arrayMatch[1];
  } else if (nMatch) {
    args = nMatch[1];
  } else {
    return code;
  }

  if (language === "python") {
    return `${code}\n\n# Auto-test Example 1\nprint(${fnName}(${args}))`;
  }
  return `${code}\n\n// Auto-test Example 1\nconsole.log(${fnName}(${args}));`;
}

/**
 * Execute JavaScript safely inside an ephemeral Blob Web Worker with timeout
 * termination and shadowed network APIs. Zero server-side execution.
 */
export async function runJavaScriptInSandbox(
  code: string,
  timeoutMs = 2500
): Promise<BrowserRunResult> {
  const started = performance.now();

  if (typeof window === "undefined" || typeof Worker === "undefined") {
    return {
      language: "javascript",
      engine: "web-worker-sandbox",
      stdout: "",
      stderr: "",
      durationMs: 0,
      timedOut: false,
      error: "Web Worker sandbox is only available in the browser.",
    };
  }

  const workerScript = `
    "use strict";
    const __logs = [];
    const __errs = [];
    const __fmt = (v) => {
      if (v === undefined) return "undefined";
      if (typeof v === "string") return v;
      try { return JSON.stringify(v); } catch { return String(v); }
    };
    const console = {
      log: (...args) => __logs.push(args.map(__fmt).join(" ")),
      info: (...args) => __logs.push(args.map(__fmt).join(" ")),
      warn: (...args) => __errs.push(args.map(__fmt).join(" ")),
      error: (...args) => __errs.push(args.map(__fmt).join(" ")),
    };
    const fetch = undefined;
    const XMLHttpRequest = undefined;
    const WebSocket = undefined;
    const importScripts = undefined;

    self.onmessage = async (event) => {
      const userCode = String(event.data || "");
      try {
        const fn = new Function("console", "fetch", "XMLHttpRequest", "WebSocket", "importScripts", userCode);
        fn(console, fetch, XMLHttpRequest, WebSocket, importScripts);
        // Allow short setTimeout(..., 0) callbacks used in closure challenges to flush
        await new Promise((resolve) => setTimeout(resolve, 30));
        self.postMessage({
          stdout: __logs.join("\\n"),
          stderr: __errs.join("\\n"),
          error: null,
        });
      } catch (err) {
        self.postMessage({
          stdout: __logs.join("\\n"),
          stderr: __errs.join("\\n"),
          error: err && err.message ? (err.name + ": " + err.message) : String(err),
        });
      }
    };
  `;

  return new Promise<BrowserRunResult>((resolve) => {
    const blob = new Blob([workerScript], { type: "text/javascript" });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    let settled = false;

    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        language: "javascript",
        engine: "web-worker-sandbox",
        stdout: "",
        stderr: "",
        durationMs: Math.round(performance.now() - started),
        timedOut: true,
        error: `Execution timed out after ${timeoutMs}ms (possible infinite loop).`,
      });
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent<{ stdout: string; stderr: string; error: string | null }>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve({
        language: "javascript",
        engine: "web-worker-sandbox",
        stdout: event.data.stdout ?? "",
        stderr: event.data.stderr ?? "",
        durationMs: Math.round(performance.now() - started),
        timedOut: false,
        error: event.data.error ?? null,
      });
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve({
        language: "javascript",
        engine: "web-worker-sandbox",
        stdout: "",
        stderr: "",
        durationMs: Math.round(performance.now() - started),
        timedOut: false,
        error: err.message || "Runtime error inside sandbox.",
      });
    };

    worker.postMessage(code);
  });
}

// ============================================================
// Pyodide WebAssembly Singleton Loader (Browser-Only)
// ============================================================

const PYODIDE_INDEX_URL = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  setStdout: (options: { batched: (text: string) => void }) => void;
  setStderr: (options: { batched: (text: string) => void }) => void;
}

declare global {
  interface Window {
    loadPyodide?: (options: { indexURL: string }) => Promise<PyodideInstance>;
  }
}

let pyodidePromise: Promise<PyodideInstance> | null = null;

async function ensurePyodideLoaded(
  onStatus?: (message: string) => void
): Promise<PyodideInstance> {
  if (pyodidePromise) return pyodidePromise;

  pyodidePromise = new Promise<PyodideInstance>((resolve, reject) => {
    const startInit = () => {
      onStatus?.("Initializing Python WebAssembly runtime...");
      if (!window.loadPyodide) {
        pyodidePromise = null;
        reject(new Error("Pyodide loader failed to attach."));
        return;
      }
      window
        .loadPyodide({ indexURL: PYODIDE_INDEX_URL })
        .then(resolve)
        .catch((err) => {
          pyodidePromise = null;
          reject(err);
        });
    };

    if (window.loadPyodide) {
      startInit();
      return;
    }

    onStatus?.("Loading Python WebAssembly engine (first run only)...");
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PYODIDE_INDEX_URL}pyodide.js"]`
    );
    if (existing) {
      existing.addEventListener("load", startInit, { once: true });
      existing.addEventListener(
        "error",
        () => {
          pyodidePromise = null;
          reject(new Error("Failed to load Pyodide from CDN."));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = `${PYODIDE_INDEX_URL}pyodide.js`;
    script.async = true;
    script.onload = startInit;
    script.onerror = () => {
      pyodidePromise = null;
      reject(new Error("Could not download Python WASM runtime from CDN."));
    };
    document.head.appendChild(script);
  });

  return pyodidePromise;
}

export async function runPythonInWasm(
  code: string,
  onStatus?: (message: string) => void
): Promise<BrowserRunResult> {
  const started = performance.now();
  const stdoutLines: string[] = [];
  const stderrLines: string[] = [];

  try {
    const pyodide = await ensurePyodideLoaded(onStatus);
    pyodide.setStdout({
      batched: (text) => stdoutLines.push(text),
    });
    pyodide.setStderr({
      batched: (text) => stderrLines.push(text),
    });

    await pyodide.runPythonAsync(code);

    return {
      language: "python",
      engine: "pyodide-wasm",
      stdout: stdoutLines.join("\n"),
      stderr: stderrLines.join("\n"),
      durationMs: Math.round(performance.now() - started),
      timedOut: false,
      error: null,
    };
  } catch (err) {
    return {
      language: "python",
      engine: "pyodide-wasm",
      stdout: stdoutLines.join("\n"),
      stderr: stderrLines.join("\n"),
      durationMs: Math.round(performance.now() - started),
      timedOut: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function runCodeInBrowser(
  language: RunnableLanguage,
  code: string,
  onStatus?: (message: string) => void
): Promise<BrowserRunResult> {
  if (language === "python") {
    return runPythonInWasm(code, onStatus);
  }
  return runJavaScriptInSandbox(code);
}
