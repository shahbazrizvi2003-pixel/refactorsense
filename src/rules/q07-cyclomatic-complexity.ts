import type { Rule } from './rule';

export const q07CyclomaticComplexity: Rule = {
  id: 'RS-Q07',
  title: 'Cyclomatic complexity limit',
  category: 'quality',
  check(_tree, _source, _options) {
    // Implemented in task 6.2
    return [];
  },
};
