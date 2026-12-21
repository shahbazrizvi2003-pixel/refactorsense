export interface Requirement { id: string; moduleId: string; kind: RequirementKind; text: string }
export const kinds = ['userStory','useCase','precondition','postcondition','mainFlow','alternativeFlow','acceptanceCriterion','businessRule','constraint','nonFunctional'] as const;
export type RequirementKind = typeof kinds[number];
export interface NamedItem { id: string; name: string; description: string }
export interface ProjectRequirements { name: string; description: string; problemStatement: string; actors: NamedItem[]; modules: NamedItem[]; requirements: Requirement[] }
