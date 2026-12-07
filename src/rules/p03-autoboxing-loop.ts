import type { Rule } from './rule';

export const p03AutoboxingLoop: Rule = {
  id: 'RS-P03',
  title: 'No autoboxing inside a loop',
  category: 'performance',
  check(_tree, _source, _options) {
    // Implemented in task 6.6
    return [];
  },
};
