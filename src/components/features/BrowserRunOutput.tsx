"use client";

import React from "react";
import { CheckCircle2, Cpu, Loader2, Terminal, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import type { BrowserRunResult } from "@/lib/runner/browser-runner";

export function BrowserRunOutput({
  result,
  running,
  statusMessage,
  expectedOutput,
  outputMatched,
}: {
  result: BrowserRunResult | null;
  running: boolean;
  statusMessage?: string | null;
  expectedOutput?: string;
  outputMatched?: boolean;
}) {
  if (!running && !result) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#050b18] text-slate-100 shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0b1324] px-4 py-2 text-[11px] font-mono">
        <span className="flex items-center gap-2 text-sky-300">
          <Terminal className="h-3.5 w-3.5" />
          Live Browser Sandbox Output
        </span>
        <div className="flex items-center gap-2">
          {result && (
            <>
              <Badge variant="outline" className="border-slate-700 text-[10px] text-slate-300">
                <Cpu className="h-3 w-3" />
                {result.engine === "pyodide-wasm" ? "Pyodide WASM" : "Web Worker"}
              </Badge>
              <span className="text-slate-400">{result.durationMs}ms</span>
              {typeof outputMatched === "boolean" && (
                <Badge variant={outputMatched ? "green" : "red"} className="text-[10px]">
                  {outputMatched ? (
                    <>
                      <CheckCircle2 className="h-3 w-3" /> MATCHES EXPECTED
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3 w-3" /> OUTPUT MISMATCH
                    </>
                  )}
                </Badge>
              )}
            </>
          )}
        </div>
      </div>

      <div className="space-y-2 p-4 font-mono text-xs leading-relaxed">
        {running ? (
          <div className="flex items-center gap-2 text-sky-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{statusMessage || "Running safely inside your browser..."}</span>
          </div>
        ) : result ? (
          <>
            {result.stdout ? (
              <pre className="whitespace-pre-wrap text-emerald-300">{result.stdout}</pre>
            ) : !result.error && !result.stderr ? (
              <p className="italic text-slate-400">(no console output produced)</p>
            ) : null}

            {result.stderr && (
              <pre className="whitespace-pre-wrap text-amber-300">{result.stderr}</pre>
            )}

            {result.error && (
              <pre className="whitespace-pre-wrap rounded-lg border border-rose-800/60 bg-rose-950/40 p-2.5 text-rose-300">
                {result.error}
              </pre>
            )}

            {expectedOutput && typeof outputMatched === "boolean" && !outputMatched && (
              <p className="border-t border-slate-800 pt-2 text-[11px] text-slate-400">
                Expected: <span className="text-emerald-300">{expectedOutput}</span>
              </p>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}
