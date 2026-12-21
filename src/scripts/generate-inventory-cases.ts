import { ProjectRequirements } from '../requirements/types';
import { generateCases, ollama } from '../ai/generator';
import fs from 'fs';
import path from 'path';

// Load InventoryTest requirements - navigate to Desktop/InventoryTest
const desktopPath = path.join(process.env.USERPROFILE || '', 'Desktop', 'InventoryTest', '.refactorsense');
const requirementsPath = path.join(desktopPath, 'requirements.json');
const rawRequirements = JSON.parse(fs.readFileSync(requirementsPath, 'utf8'));

const project: ProjectRequirements = rawRequirements;

console.log(`\nGenerating cases for ${project.requirements.length} Inventory requirements...`);

generateCases(project, ollama)
  .then(report => {
    console.log('\n=== COVERAGE REPORT ===');
    console.log(`Total Requirements: ${report.totalRequirements}`);
    console.log(`Covered: ${report.coveredRequirements}/${report.totalRequirements} (${report.coveragePercentage}%)`);
    console.log(`Uncovered: ${report.uncoveredRequirements.join(', ')}`);

    console.log('\n=== GENERATED CASES ===');
    report.cases.forEach(c => {
      const support = c.supportedValidation ? '✓' : '✗';
      console.log(`${support} ${c.id} [${c.requirementId}] ${c.validationType}`);
      console.log(`   ${c.title}`);
      console.log(`   Condition: ${c.condition}`);
    });

    // Save to file
    const outPath = path.join(desktopPath, 'cases.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    
    // Save in proper catalogue format
    const catalogue = {
      version: 1,
      requirementsHash: 'inventory-v1',
      generatedAt: new Date().toISOString(),
      cases: report.cases,
      coverage: report,
    };
    
    fs.writeFileSync(outPath, JSON.stringify(catalogue, null, 2));
    console.log(`\nCases saved to ${outPath}`);
  })
  .catch(err => {
    console.error('Generation failed:', err.message);
    process.exit(1);
  });
