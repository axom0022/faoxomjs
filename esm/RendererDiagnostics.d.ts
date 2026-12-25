export class RendererDiagnostics {
  profiler: any;
  ledger: any;
  compilation: any;
  frameBudgetMs: number;
  maximumWarnings: number;
  warnings: any[];
  captures: any[];
  constructor(options?: { profiler?: any; ledger?: any; compilation?: any; timeline?: any; deprecations?: any; frameBudgetMs?: number; maximumWarnings?: number; localOnly?: boolean; hypothesisTesting?: boolean });
  warn(code: string, message: string, data?: any): any;
  inspect(): any;
  diagnose(state?: any): any;
  diagnoseArtifacts(metrics?: { missingPixelRatio?: number; temporalDifference?: number; temporalThreshold?: number; edgeDiscontinuity?: number; edgeThreshold?: number; shaderErrors?: number }): any;
  plainLanguage(report: any): string;
  testHypothesis(id: string, runner: (context: any) => any | Promise<any>, context?: any): Promise<any>;
  capture(label?: string, extra?: any): any;
  clearWarnings(): this;
  report(): any;
}
