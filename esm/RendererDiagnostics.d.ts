export class RendererDiagnostics {
  profiler: any;
  ledger: any;
  compilation: any;
  frameBudgetMs: number;
  maximumWarnings: number;
  warnings: any[];
  captures: any[];
  constructor(options?: { profiler?: any; ledger?: any; compilation?: any; timeline?: any; deprecations?: any; frameBudgetMs?: number; maximumWarnings?: number });
  warn(code: string, message: string, data?: any): any;
  inspect(): any;
  capture(label?: string, extra?: any): any;
  clearWarnings(): this;
  report(): any;
}
