import { ProjectRequirements } from '../requirements/types';
import { generateCases, ollama } from '../ai/generator';
import fs from 'fs';
import path from 'path';

// Load HospitalTest requirements
const requirementsPath = path.join(__dirname, '..', '..', 'samples', 'requirements', 'hospital.json');
const rawRequirements = JSON.parse(fs.readFileSync(requirementsPath, 'utf8'));

const project: ProjectRequirements = rawRequirements;

console.log(`\nGenerating cases for ${project.requirements.length} requirements...`);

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
    const outPath = path.join(__dirname, '..', 'cases', 'hospital-cases.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
    console.log(`\nCases saved to ${outPath}`);
  })
  .catch(err => {
    console.error('Generation failed:', err.message);
    process.exit(1);
  });
