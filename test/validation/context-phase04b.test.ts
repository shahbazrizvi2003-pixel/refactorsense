import { describe, it, expect } from 'vitest';
import { retrieveRelevantCases } from '../../src/validation/context';
type Project = Parameters<typeof retrieveRelevantCases>[0];
type Cases = Parameters<typeof retrieveRelevantCases>[1];
const modules = [
  { id: 'MOD-ADMISSION', name: 'Patient Admission' },
  { id: 'MOD-DISCHARGE', name: 'Patient Discharge' },
  { id: 'MOD-APPOINTMENT', name: 'Appointment Booking' },
  { id: 'MOD-BILLING', name: 'Hospital Billing' },
];
const project = { modules } as Project;
const cases = modules.flatMap(m => Array.from({length: 6}, () => ({ moduleId: m.id }))) as Cases;
function match(classNames: string[], functionNames: string[], currentClassName?: string, currentFunctionName?: string) {
  return retrieveRelevantCases(project, cases, { classNames, functionNames, currentClassName, currentFunctionName, allSymbols: [...classNames, ...functionNames].join(' ') });
}
describe('Phase 04B structural module identification', () => {
  it('selects discharge despite admission helper at file level', () => {
    const r = match(['PatientDischarge'], ['discharge_patient', 'has_active_admission', 'get_occupied_beds']);
    expect(r.matchedModuleId).toBe('MOD-DISCHARGE');
    expect(r.ambiguous).toBe(false);
    expect(r.relevantCases).toHaveLength(6);
  });
  it('retains enclosing class inside a misleading helper', () => {
    expect(match(['PatientDischarge'], ['has_active_admission'], 'PatientDischarge', 'has_active_admission').matchedModuleId).toBe('MOD-DISCHARGE');
  });
  it.each([['PatientAdmission','MOD-ADMISSION'], ['AppointmentBooking','MOD-APPOINTMENT'], ['HospitalBilling','MOD-BILLING'], ['patient_discharge','MOD-DISCHARGE']])('matches %s', (name,id) => {
    expect(match([name], []).matchedModuleId).toBe(id);
  });
  it('blocks shared-only and unknown context', () => {
    for (const name of ['Patient','Utility']) {
      const r = match([name], []);
      expect(r.ambiguous).toBe(true);
      expect(r.relevantCases).toEqual([]);
    }
  });
  it('blocks conflicting classes without a cursor scope', () => {
    expect(match(['PatientAdmission','PatientDischarge'], []).ambiguous).toBe(true);
  });
  it('uses cursor class in a multi-class file', () => {
    expect(match(['PatientAdmission','PatientDischarge'], [], 'PatientDischarge').matchedModuleId).toBe('MOD-DISCHARGE');
  });
  it('supports standalone functions', () => {
    expect(match([], ['discharge_patient'], undefined, 'discharge_patient').matchedModuleId).toBe('MOD-DISCHARGE');
  });
  it('does not depend on hospital-specific names', () => {
    const p = { modules: [{id:'A',name:'Order Creation'},{id:'B',name:'Order Cancellation'}] } as Project;
    expect(retrieveRelevantCases(p, [], {classNames:['OrderCancellation'],functionNames:['create_order'],allSymbols:'OrderCancellation create_order'}).matchedModuleId).toBe('B');
  });
});
