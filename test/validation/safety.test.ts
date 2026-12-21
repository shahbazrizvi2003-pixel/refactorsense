import { describe, it, expect } from 'vitest';
import { runGate } from '../../src/gate/gate';
import { evaluateCandidates } from '../../src/validation/evidence';
describe('requirement gate safety', () => {
 it('blocks an empty case set', () => expect(runGate([],2).allowed).toBe(false));
 it('never passes candidate prose', () => expect(evaluateCandidates([{id:'C',requirementId:'R',moduleId:'M',title:'Guard',condition:'x',expectedEvidence:'if x',status:'unverified'}])[0].status).toBe('unverified'));
});
