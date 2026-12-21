/**
 * Phase 4C Baseline Measurement
 * 
 * Measures Phase 4B performance with enhanced prompt and semantic validation.
 * Compares against Phase 4A baseline (original v2.1.3).
 * 
 * Usage: npx tsx scripts/phase-4c-baseline.ts
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateCases, buildPrompt } from '../src/ai/generator';
import { ProjectRequirements } from '../src/requirements/types';

interface RequestMetric {
  requestNum: number;
  promptSize: number;
  responseSize: number;
  durationMs: number;
  success: boolean;
  error?: string;
}

interface Phase4BResult {
  timestamp: string;
  implementation: 'phase-4b-semantic-validation';
  testDataset: string;
  requirementCount: number;
  ollama: {
    model: string;
    temperature: number;
  };
  measurements: {
    totalDurationMs: number;
    ollama: {
      requestCount: number;
      successfulRequests: number;
      failedRetries: number;
      avgRequestDurationMs: number;
      minRequestDurationMs: number;
      maxRequestDurationMs: number;
    };
    prompt: {
      initialPromptSize: number;
      avgPromptSize: number;
    };
    output: {
      generatedCaseCount: number;
      coveredRequirementCount: number;
      supportedRequirementCount: number;
      coveragePercentage: number;
    };
  };
  comparisonToPhase4A: {
    totalTimeChange: { ms: number; percentage: number };
    requestCountChange: number;
    promptSizeChange: { chars: number; percentage: number };
  };
}

async function runPhase4BBaseline(): Promise<void> {
  const inventory = JSON.parse(
    readFileSync(join(process.cwd(), 'samples/requirements/inventory.json'), 'utf8')
  ) as ProjectRequirements;

  const startTime = Date.now();
  const startDate = new Date().toISOString();

  console.log('=== PHASE 4C BASELINE — Phase 4B Performance Measurement ===\n');
  console.log(`Dataset: Inventory Management System (24 requirements)`);
  console.log(`Implementation: Phase 4B (Enhanced Prompt + Semantic Validation)`);
  console.log(`Model: qwen2.5-coder:7b, Temperature: 0`);
  console.log(`Start: ${startDate}\n`);

  const metrics: RequestMetric[] = [];
  let generationError: Error | null = null;

  try {
    console.log('Building initial prompt...');
    const initialPrompt = buildPrompt(inventory);
    console.log(`Initial prompt size: ${initialPrompt.length} characters\n`);

    // Instrumented transport for detailed measurements
    const transport = async (prompt: string): Promise<unknown> => {
      const requestStart = Date.now();
      const promptSize = prompt.length;
      const requestNum = metrics.length + 1;

      try {
        console.log(`  → Request ${requestNum}: Sending prompt (${promptSize} chars)...`);
        
        // Note: ollama() function already imported and available
        const { ollama } = await import('../src/ai/generator');
        const response = await ollama(prompt);
        
        const requestEnd = Date.now();
        const responseSize = JSON.stringify(response).length;
        const duration = requestEnd - requestStart;

        console.log(
          `  ✓ Response received in ${duration}ms (response: ${responseSize} chars)`
        );

        metrics.push({
          requestNum,
          promptSize,
          responseSize,
          durationMs: duration,
          success: true,
        });

        return response;
      } catch (error) {
        const requestEnd = Date.now();
        const duration = requestEnd - requestStart;
        const errorMsg = error instanceof Error ? error.message : String(error);

        console.log(`  ✗ Request ${requestNum} failed after ${duration}ms: ${errorMsg}`);

        metrics.push({
          requestNum,
          promptSize,
          responseSize: 0,
          durationMs: duration,
          success: false,
          error: errorMsg,
        });

        throw error;
      }
    };

    console.log('Generating test cases with semantic validation...\n');
    const coverage = await generateCases(inventory, transport, 3);
    const totalTime = Date.now() - startTime;

    // Analysis
    const successfulRequests = metrics.filter(m => m.success).length;
    const failedRequests = metrics.filter(m => !m.success).length;
    const totalRequestDuration = metrics.reduce((sum, m) => sum + m.durationMs, 0);
    const avgRequestDuration = metrics.length > 0 ? Math.round(totalRequestDuration / metrics.length) : 0;
    const minRequestDuration = metrics.length > 0 ? Math.min(...metrics.map(m => m.durationMs)) : 0;
    const maxRequestDuration = metrics.length > 0 ? Math.max(...metrics.map(m => m.durationMs)) : 0;
    const avgPromptSize = metrics.length > 0 ? Math.round(metrics.reduce((sum, m) => sum + m.promptSize, 0) / metrics.length) : 0;

    // Phase 4A comparison data (from Phase 4A measurement)
    const phase4AData = {
      totalDurationMs: 159333,
      requestCount: 2,
      avgPromptSize: 6651,
    };

    const result: Phase4BResult = {
      timestamp: startDate,
      implementation: 'phase-4b-semantic-validation',
      testDataset: 'Inventory Management System',
      requirementCount: inventory.requirements.length,
      ollama: {
        model: 'qwen2.5-coder:7b',
        temperature: 0,
      },
      measurements: {
        totalDurationMs: totalTime,
        ollama: {
          requestCount: metrics.length,
          successfulRequests,
          failedRetries: failedRequests,
          avgRequestDurationMs: avgRequestDuration,
          minRequestDurationMs: minRequestDuration,
          maxRequestDurationMs: maxRequestDuration,
        },
        prompt: {
          initialPromptSize: initialPrompt.length,
          avgPromptSize,
        },
        output: {
          generatedCaseCount: coverage.cases.length,
          coveredRequirementCount: coverage.coveredRequirements,
          supportedRequirementCount: coverage.supportedRequirements || 0,
          coveragePercentage: coverage.coveragePercentage,
        },
      },
      comparisonToPhase4A: {
        totalTimeChange: {
          ms: totalTime - phase4AData.totalDurationMs,
          percentage: Math.round(((totalTime - phase4AData.totalDurationMs) / phase4AData.totalDurationMs) * 100),
        },
        requestCountChange: metrics.length - phase4AData.requestCount,
        promptSizeChange: {
          chars: avgPromptSize - phase4AData.avgPromptSize,
          percentage: Math.round(((avgPromptSize - phase4AData.avgPromptSize) / phase4AData.avgPromptSize) * 100),
        },
      },
    };

    // Output results
    console.log('\n=== PHASE 4B MEASUREMENT RESULTS ===\n');
    console.log(`Total Duration: ${result.measurements.totalDurationMs}ms (${(result.measurements.totalDurationMs / 1000).toFixed(1)}s)`);
    console.log(`\nComparison to Phase 4A Baseline:`);
    console.log(`  Time: ${result.comparisonToPhase4A.totalTimeChange.ms > 0 ? '+' : ''}${result.comparisonToPhase4A.totalTimeChange.ms}ms (${result.comparisonToPhase4A.totalTimeChange.percentage > 0 ? '+' : ''}${result.comparisonToPhase4A.totalTimeChange.percentage}%)`);
    console.log(`  Requests: ${result.comparisonToPhase4A.requestCountChange > 0 ? '+' : ''}${result.comparisonToPhase4A.requestCountChange}`);
    console.log(`  Prompt Size: ${result.comparisonToPhase4A.promptSizeChange.chars > 0 ? '+' : ''}${result.comparisonToPhase4A.promptSizeChange.chars} chars (${result.comparisonToPhase4A.promptSizeChange.percentage > 0 ? '+' : ''}${result.comparisonToPhase4A.promptSizeChange.percentage}%)`);
    console.log(`\nOllama Requests:`);
    console.log(`  Count: ${result.measurements.ollama.requestCount}`);
    console.log(`  Successful: ${result.measurements.ollama.successfulRequests}`);
    console.log(`  Failed/Retried: ${result.measurements.ollama.failedRetries}`);
    console.log(`  Average Duration: ${result.measurements.ollama.avgRequestDurationMs}ms`);
    console.log(`\nOutput Metrics:`);
    console.log(`  Generated Cases: ${result.measurements.output.generatedCaseCount}`);
    console.log(`  Coverage: ${result.measurements.output.coveredRequirementCount}/${inventory.requirements.length} (${result.measurements.output.coveragePercentage}%)`);
    console.log(`  Supported by Static Validator: ${result.measurements.output.supportedRequirementCount}`);

    console.log('\n=== MEASUREMENT COMPLETE ===\n');
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    const totalTime = Date.now() - startTime;
    console.error(`\n✗ Baseline measurement failed after ${totalTime}ms`);
    console.error(
      `Error: ${error instanceof Error ? error.message : String(error)}`
    );
    process.exit(1);
  }
}

runPhase4BBaseline().catch(error => {
  console.error('Baseline script error:', error);
  process.exit(1);
});
