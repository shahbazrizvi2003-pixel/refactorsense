/**
 * Phase 4A Performance Baseline Measurement
 *
 * Measures candidate generation performance using the existing implementation
 * and isolated test data before optimization in Phase 4B-C.
 *
 * Usage: npx tsx scripts/phase-4a-baseline.ts
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateCases, buildPrompt, ollama } from '../src/ai/generator';
import { ProjectRequirements } from '../src/requirements/types';

interface MeasurementResult {
  timestamp: string;
  testDataset: string;
  requirementCount: number;
  ollama: {
    model: string;
    temperature: number;
    maxTokens: number | 'unlimited';
  };
  hardware: {
    platform: string;
    nodeVersion: string;
  };
  measurements: {
    totalDurationMs: number;
    ollama: {
      requestCount: number;
      successfulRequests: number;
      failedRetries: number;
      totalRequestDurationMs: number;
      avgRequestDurationMs: number;
      minRequestDurationMs: number;
      maxRequestDurationMs: number;
    };
    generation: {
      promptSizeChars: number;
      avgResponseSizeChars: number;
      minResponseSizeChars: number;
      maxResponseSizeChars: number;
    };
    output: {
      generatedCaseCount: number;
      coveredRequirementCount: number;
      uncoveredRequirementCount: string[];
      supportedRequirementCount: number;
      invalidOrContradictoryCaseCount: number;
      coveragePercentage: number;
    };
  };
}

interface RequestMetric {
  durationMs: number;
  promptSize: number;
  responseSize: number;
  success: boolean;
}

async function runBaseline(): Promise<void> {
  const inventory = JSON.parse(
    readFileSync(join(process.cwd(), 'samples/requirements/inventory.json'), 'utf8')
  ) as ProjectRequirements;

  const startTime = Date.now();
  const startDate = new Date().toISOString();

  console.log('=== PHASE 4A PERFORMANCE BASELINE ===\n');
  console.log(`Dataset: Inventory Management System`);
  console.log(`Requirements: ${inventory.requirements.length}`);
  console.log(`Model: qwen2.5-coder:7b`);
  console.log(`Temperature: 0 (deterministic)`);
  console.log(`Start: ${startDate}\n`);

  const metrics: RequestMetric[] = [];
  let generationError: Error | null = null;

  try {
    // Measure with instrumented transport layer
    const transport = async (prompt: string): Promise<unknown> => {
      const requestStart = Date.now();
      const promptSize = prompt.length;

      try {
        console.log(`  → Sending request (prompt: ${promptSize} chars)...`);
        const response = await ollama(prompt);
        const requestEnd = Date.now();
        const responseSize = JSON.stringify(response).length;
        const duration = requestEnd - requestStart;

        console.log(
          `  ✓ Response received in ${duration}ms (response: ${responseSize} chars)`
        );

        metrics.push({
          durationMs: duration,
          promptSize,
          responseSize,
          success: true,
        });

        return response;
      } catch (error) {
        const requestEnd = Date.now();
        const duration = requestEnd - requestStart;

        console.log(
          `  ✗ Request failed after ${duration}ms: ${
            error instanceof Error ? error.message : String(error)
          }`
        );

        metrics.push({
          durationMs: duration,
          promptSize,
          responseSize: 0,
          success: false,
        });

        throw error;
      }
    };

    console.log('Generating test cases...\n');
    const coverage = await generateCases(inventory, transport, 3);

    const totalTime = Date.now() - startTime;

    // Analyze results
    const successfulRequests = metrics.filter(m => m.success).length;
    const failedRequests = metrics.filter(m => !m.success).length;
    const totalRequestDuration = metrics.reduce((sum, m) => sum + m.durationMs, 0);
    const avgResponseSize =
      metrics.length > 0
        ? Math.round(metrics.reduce((sum, m) => sum + m.responseSize, 0) / metrics.length)
        : 0;
    const minResponseSize = metrics.length > 0 ? Math.min(...metrics.map(m => m.responseSize)) : 0;
    const maxResponseSize = metrics.length > 0 ? Math.max(...metrics.map(m => m.responseSize)) : 0;
    const avgPromptSize =
      metrics.length > 0
        ? Math.round(metrics.reduce((sum, m) => sum + m.promptSize, 0) / metrics.length)
        : 0;

    const result: MeasurementResult = {
      timestamp: startDate,
      testDataset: 'Inventory Management System',
      requirementCount: inventory.requirements.length,
      ollama: {
        model: 'qwen2.5-coder:7b',
        temperature: 0,
        maxTokens: 'unlimited',
      },
      hardware: {
        platform: process.platform,
        nodeVersion: process.version,
      },
      measurements: {
        totalDurationMs: totalTime,
        ollama: {
          requestCount: metrics.length,
          successfulRequests,
          failedRetries: failedRequests,
          totalRequestDurationMs: totalRequestDuration,
          avgRequestDurationMs: metrics.length > 0 ? Math.round(totalRequestDuration / metrics.length) : 0,
          minRequestDurationMs:
            metrics.length > 0 ? Math.min(...metrics.map(m => m.durationMs)) : 0,
          maxRequestDurationMs:
            metrics.length > 0 ? Math.max(...metrics.map(m => m.durationMs)) : 0,
        },
        generation: {
          promptSizeChars: avgPromptSize,
          avgResponseSizeChars: avgResponseSize,
          minResponseSizeChars: minResponseSize,
          maxResponseSizeChars: maxResponseSize,
        },
        output: {
          generatedCaseCount: coverage.cases.length,
          coveredRequirementCount: coverage.coveredRequirements,
          uncoveredRequirementCount: coverage.uncoveredRequirements,
          supportedRequirementCount: coverage.supportedRequirements || 0,
          invalidOrContradictoryCaseCount: 0, // TODO: measure from validation
          coveragePercentage: coverage.coveragePercentage,
        },
      },
    };

    // Output results
    console.log('\n=== MEASUREMENT RESULTS ===\n');
    console.log(`Total Duration: ${result.measurements.totalDurationMs}ms`);
    console.log(`\nOllama Requests:`);
    console.log(`  Count: ${result.measurements.ollama.requestCount}`);
    console.log(`  Successful: ${result.measurements.ollama.successfulRequests}`);
    console.log(`  Failed/Retried: ${result.measurements.ollama.failedRetries}`);
    console.log(`  Total Time: ${result.measurements.ollama.totalRequestDurationMs}ms`);
    console.log(`  Avg Time: ${result.measurements.ollama.avgRequestDurationMs}ms`);
    console.log(`  Min Time: ${result.measurements.ollama.minRequestDurationMs}ms`);
    console.log(`  Max Time: ${result.measurements.ollama.maxRequestDurationMs}ms`);
    console.log(`\nGeneration Metrics:`);
    console.log(`  Prompt Size (avg): ${result.measurements.generation.promptSizeChars} chars`);
    console.log(`  Response Size (avg): ${result.measurements.generation.avgResponseSizeChars} chars`);
    console.log(`  Response Size (min): ${result.measurements.generation.minResponseSizeChars} chars`);
    console.log(`  Response Size (max): ${result.measurements.generation.maxResponseSizeChars} chars`);
    console.log(`\nOutput Metrics:`);
    console.log(`  Generated Cases: ${result.measurements.output.generatedCaseCount}`);
    console.log(`  Covered Requirements: ${result.measurements.output.coveredRequirementCount}/${result.requirementCount}`);
    console.log(`  Coverage: ${result.measurements.output.coveragePercentage}%`);
    console.log(`  Supported by Validator: ${result.measurements.output.supportedRequirementCount}`);

    if (result.measurements.output.uncoveredRequirementCount.length > 0) {
      console.log(
        `  Uncovered: ${result.measurements.output.uncoveredRequirementCount.join(', ')}`
      );
    }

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

runBaseline().catch(error => {
  console.error('Baseline script error:', error);
  process.exit(1);
});
