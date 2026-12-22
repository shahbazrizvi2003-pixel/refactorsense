import { request } from 'node:http';
import { loadRequirements } from '../requirements/repository';
import { loadCases } from '../cases/repository';
import type { Finding } from '../gate/gate';
import type { CodeContext } from '../validation/context';

export interface RequirementCoverageInfo {
  totalRequirements: number;
  coveredRequirements: number;
  uncoveredRequirements: string[];
  coveragePercentage: number;
  supportedRequirements?: number;
}

export interface ValidationDisplayData {
  fileName: string;
  currentFunction?: string;
  currentClass?: string;
  module: string;
  caseCount: number;
  passedCount: number;
  failedCount: number;
  unverifiedCount: number;
  cases: Array<{
    id: string;
    requirementId: string;
    status: 'passed' | 'failed' | 'unverified';
    message: string;
    title?: string;
    condition?: string;
    expectedEvidence?: string;
    line: number;
  }>;
  gateStatus: {
    allowed: boolean;
    reason: string;
  };
  timestamp: number;
}

export interface SidebarData {
  requirementsCount: number;
  casesCount: number;
  unverifiedCount: number;
  ollamaConnected: boolean;
  ollamaError?: string;
  coverageInfo?: RequirementCoverageInfo;
  currentValidation?: ValidationDisplayData;
}

export async function getSidebarData(root: string): Promise<SidebarData> {
  const data: SidebarData = {
    requirementsCount: 0,
    casesCount: 0,
    unverifiedCount: 0,
    ollamaConnected: false,
  };

  // Load requirements
  try {
    const project = await loadRequirements(root);
    data.requirementsCount = project.requirements.length;

    // Load cases if they exist
    try {
      const catalogue = await loadCases(root, project);
      data.casesCount = catalogue.cases.length;
      data.unverifiedCount = catalogue.cases.filter(c => c.status === 'unverified').length;
      
      // Extract coverage information
      if (catalogue.coverage) {
        data.coverageInfo = {
          totalRequirements: catalogue.coverage.totalRequirements || project.requirements.length,
          coveredRequirements: catalogue.coverage.coveredRequirements || 0,
          uncoveredRequirements: catalogue.coverage.uncoveredRequirements || 
            project.requirements.map(r => r.id),
          coveragePercentage: catalogue.coverage.coveragePercentage || 0,
          supportedRequirements: catalogue.coverage.supportedRequirements,
        };
      }
    } catch (e) {
      // No cases yet, that's fine
      data.unverifiedCount = 0;
      data.coverageInfo = {
        totalRequirements: project.requirements.length,
        coveredRequirements: 0,
        uncoveredRequirements: project.requirements.map(r => r.id),
        coveragePercentage: 0,
      };
    }
  } catch (e) {
    // No requirements yet
    data.requirementsCount = 0;
  }

  // Check Ollama connection
  data.ollamaConnected = await checkOllamaConnection();

  return data;
}

/**
 * Convert validation results to display format for sidebar.
 */
export function formatValidationForDisplay(
  fileName: string,
  context: CodeContext,
  findings: Finding[],
  minPass: number = 2
): ValidationDisplayData {
  const passedFindings = findings.filter(f => f.status === 'passed');
  const failedFindings = findings.filter(f => f.status === 'failed');
  const unverifiedFindings = findings.filter(f => f.status === 'unverified');

  const passedCount = new Set(passedFindings.map(f => f.ruleId)).size;
  const failedCount = new Set(failedFindings.map(f => f.ruleId)).size;
  const unverifiedCount = new Set(unverifiedFindings.map(f => f.ruleId)).size;
  const effectiveMinPass = Math.max(2, minPass);

  return {
    fileName,
    currentFunction: context.currentFunctionName,
    currentClass: context.currentClassName,
    module: context.ambiguous ? 'Unknown (Ambiguous)' : (context.matchedModuleId || 'Unknown'),
    caseCount: findings.length,
    passedCount,
    failedCount,
    unverifiedCount,
    cases: findings.map(f => ({
      id: f.ruleId,
      requirementId: context.relevantCases.find(c => c.id === f.ruleId)?.requirementId || '',
      status: (f.status || 'unverified') as 'passed' | 'failed' | 'unverified',
      message: f.message,
      title: context.relevantCases.find(c => c.id === f.ruleId)?.title,
      condition: context.relevantCases.find(c => c.id === f.ruleId)?.condition,
      expectedEvidence: context.relevantCases.find(c => c.id === f.ruleId)?.expectedEvidence,
      line: f.line,
    })),
    gateStatus: {
      allowed: passedCount >= effectiveMinPass,
      reason: passedCount >= effectiveMinPass ? `${passedCount} passed` : `Only ${passedCount} passed (need ${effectiveMinPass})`,
    },
    timestamp: Date.now(),
  };
}

function checkOllamaConnection(): Promise<boolean> {
  return new Promise((resolve) => {
    const req = request(
      {
        hostname: '127.0.0.1',
        port: 11434,
        path: '/api/tags',
        method: 'GET',
        timeout: 2000,
      },
      (res) => {
        resolve(res.statusCode === 200);
      }
    );

    req.on('error', () => {
      resolve(false);
    });

    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}
