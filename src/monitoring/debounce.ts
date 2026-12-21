/**
 * Phase 6 - Debounce module for analysis throttling.
 * Prevents analysis on every keystroke.
 */

export interface DebouncedAnalysis {
  cancel(): void;
  pending(): boolean;
}

let pendingTimeout: NodeJS.Timeout | undefined;
let lastAnalysisTime = 0;
let lastAnalysisSource = '';

export function createDebouncedAnalyzer<T>(
  handler: () => Promise<T>,
  delayMs = 500
): () => DebouncedAnalysis {
  return () => {
    // Cancel pending analysis
    if (pendingTimeout) {
      clearTimeout(pendingTimeout);
      pendingTimeout = undefined;
    }

    // Schedule new analysis
    let cancelled = false;
    pendingTimeout = setTimeout(async () => {
      if (cancelled) return;
      pendingTimeout = undefined;
      
      try {
        await handler();
        lastAnalysisTime = Date.now();
      } catch (err) {
        console.error('[RefactorSense] Debounced analysis error:', err);
      }
    }, delayMs);

    return {
      cancel: () => {
        cancelled = true;
        if (pendingTimeout) {
          clearTimeout(pendingTimeout);
          pendingTimeout = undefined;
        }
      },
      pending: () => !cancelled && pendingTimeout !== undefined,
    };
  };
}

/**
 * Check if analysis result is stale compared to source version.
 * Prevents outdated results from replacing newer ones.
 */
export function isResultStale(analysisTimestamp: number, sourceVersion: number): boolean {
  // If analysis is significantly older than current time and version changed, it's stale
  return Date.now() - analysisTimestamp > 5000 && sourceVersion > 0;
}

export function recordSourceChange(source: string): boolean {
  const hasChanged = source !== lastAnalysisSource;
  if (hasChanged) {
    lastAnalysisSource = source;
  }
  return hasChanged;
}

export function getAnalysisMetadata() {
  return {
    lastAnalysisTime,
    pending: pendingTimeout !== undefined,
  };
}
