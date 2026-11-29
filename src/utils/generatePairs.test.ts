import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { GeneratedPairs, generatePairs, generateGenerationHash, isPrevented, validateParticipants } from './generatePairs';
import { Participant, Rule } from '../types';
import { parseParticipantsText, ParseSuccess } from './parseParticipants';

describe('generatePairs', () => {
  // Arbitrary to generate valid participant names (non-empty strings)
  const nameArb = fc.string({ minLength: 1 }).map(s => s.trim()).filter(s => s.length > 0);

  // Arbitrary to generate a valid participant
  const participantArb = fc.record({
    id: fc.string(),
    name: nameArb,
    rules: fc.array(
      fc.record({
        type: fc.constantFrom<'must' | 'mustNot'>('must', 'mustNot'),
        targetParticipantId: fc.integer({ min: 0 })
      }),
      { maxLength: 3 }
    )
  });

  // Updated participantsArb to generate valid rule combinations
  const participantsArb = fc.dictionary(
    fc.string(),
    participantArb,
    { minKeys: 2, maxKeys: 10 }
  ).map(participants => {
    // Fix rule IDs and ensure rule consistency
    return Object.fromEntries(
      Object.entries(participants).map(([id, participant]) => {
        const rules = participant.rules
          // Remove duplicate rules for the same target
          .filter((rule, index, self) => 
            index === self.findIndex(r => r.targetParticipantId === rule.targetParticipantId)
          )
          // Ensure valid IDs
          .map(r => ({
            ...r,
            targetParticipantId: Object.keys(participants)[
              r.targetParticipantId % Object.keys(participants).length
            ]
          }));

        // Ensure no more than one MUST rule
        const mustRules = rules.filter(r => r.type === 'must');
        const validRules = mustRules.length > 1 
          ? [mustRules[0], ...rules.filter(r => r.type === 'mustNot')]
          : rules;

        // Remove conflicting MUST/MUST NOT rules
        const mustRule = validRules.find(r => r.type === 'must');
        const finalRules = mustRule
          ? validRules.filter(r => 
              r.type === 'must' || 
              r.targetParticipantId !== mustRule.targetParticipantId
            )
          : validRules;

        return [id, {
          ...participant,
          id,
          rules: finalRules
        }];
      })
    );
  });

  it('should always return valid pairings or null', () => {
    fc.assert(
      fc.property(participantsArb, (participants) => {
        const result = generatePairs(participants);
        
        if (result === null) {
          return true; // Null is a valid result
        }

        // Properties that must hold for valid pairings:
        expect(result.pairings).toHaveLength(Object.keys(participants).length);
        
        const givers = new Set(result.pairings.map(({giver}) => giver.id));
        const receivers = new Set(result.pairings.map(({receiver}) => receiver.id));
        
        // Everyone gives exactly once
        expect(givers.size).toBe(Object.keys(participants).length);
        // Everyone receives exactly once
        expect(receivers.size).toBe(Object.keys(participants).length);
        
        // All MUST rules are respected
        result.pairings.forEach(({giver, receiver}) => {
          const mustRules = participants[giver.id].rules.filter(r => r.type === 'must');
          
          mustRules.forEach(rule => {
            expect(receiver.id).toBe(rule.targetParticipantId);
          });
        });

        // All MUST NOT rules are respected
        result.pairings.forEach(({giver, receiver}) => {
          const mustNotRules = participants[giver.id].rules.filter(r => r.type === 'mustNot');
          
          mustNotRules.forEach(rule => {
            expect(receiver.id).not.toBe(rule.targetParticipantId);
          });
        });

        // MUST NOT rules work both ways
        result.pairings.forEach(({giver, receiver}) => {
          expect(isPrevented(participants[giver.id], participants[receiver.id])).toBe(false);
        });

        // No self-assignments unless required by MUST rule
        result.pairings.forEach(({giver, receiver}) => {
          if (giver.id === receiver.id) {
            const selfAssignmentRequired = participants[giver.id].rules.some(
              (r: Rule) => r.type === 'must' && r.targetParticipantId === giver.id
            );
            expect(selfAssignmentRequired).toBe(true);
          }
        });
      })
    );
  });

  it('should return null for impossible configurations', () => {
    // Test case: everyone MUST NOT give to everyone else
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 5 }), (size) => {
        const participants: Record<string, Participant> = {};
        for (let i = 0; i < size; i++) {
          const id = `person${i}`;
          participants[id] = {
            id,
            name: `Person${i}`,
            rules: Object.keys(participants).map(targetId => ({
              type: 'mustNot' as const,
              targetParticipantId: targetId
            }))
          };
        }

        const result = generatePairs(participants);
        expect(result).toBeNull();
      })
    );
  });

  it('should handle circular MUST rules correctly', () => {
    const participants: Record<string, Participant> = {
      'A': { id: 'A', name: 'A', rules: [{ type: 'must', targetParticipantId: 'B' }] },
      'B': { id: 'B', name: 'B', rules: [{ type: 'must', targetParticipantId: 'C' }] },
      'C': { id: 'C', name: 'C', rules: [{ type: 'must', targetParticipantId: 'A' }] },
    };

    const result = generatePairs(participants);
    expect(result?.pairings.map(({giver, receiver}) => [
      participants[giver.id],
      participants[receiver.id],
    ])).toEqual([
      [participants['A'], participants['B']],
      [participants['B'], participants['C']],
      [participants['C'], participants['A']],
    ]);
  });

  it('should return null for invalid rule configurations', () => {
    // Test multiple MUST rules
    const multiMustParticipants: Record<string, Participant> = {
      'A': { 
        id: 'A',
        name: 'A', 
        rules: [
          { type: 'must', targetParticipantId: 'B' },
          { type: 'must', targetParticipantId: 'C' }
        ] 
      },
      'B': { id: 'B', name: 'B', rules: [] },
      'C': { id: 'C', name: 'C', rules: [] },
    };

    expect(generatePairs(multiMustParticipants)).toBeNull();

    // Test conflicting MUST/MUST NOT rules
    const conflictingRulesParticipants: Record<string, Participant> = {
      'A': { 
        id: 'A',
        name: 'A', 
        rules: [
          { type: 'must', targetParticipantId: 'B' },
          { type: 'mustNot', targetParticipantId: 'B' }
        ] 
      },
      'B': { id: 'B', name: 'B', rules: [] },
    };

    expect(generatePairs(conflictingRulesParticipants)).toBeNull();
  });

  it('should support generating complex configurations', () => {
    const parseResult = parseParticipantsText(`
      Alice !Brian !Claire
      Brian !Alice !Claire
      Claire !Brian !Alice
      Ethan !Fiona !Grace !Hannah !Ivy !Jack !Kyle
      Fiona !Ethan !Grace !Hannah !Ivy !Jack !Kyle
      Grace !Fiona !Ethan !Hannah !Ivy !Jack !Kyle
      Hannah !Fiona !Grace !Ethan !Ivy !Jack !Kyle
      Ivy !Fiona !Grace !Hannah !Ethan !Jack !Kyle
      Kyle !Fiona !Grace !Hannah !Ethan !Jack !Ivy
      Logan !Sophie
      Sophie !Logan
      Matthew !Nina !Olivia !Paige !Quinn !Ryan
      Nina !Matthew !Olivia !Paige !Quinn !Ryan
      Olivia !Nina !Matthew !Paige !Quinn !Ryan
      Paige !Nina !Olivia !Matthew !Quinn !Ryan
      Jack !Fiona !Grace !Hannah !Ethan !Ivy !Kyle
      Quinn !Matthew !Nina !Olivia !Paige !Ryan
      Ryan !Quinn !Matthew !Nina !Olivia !Paige
    `);

    expect(parseResult.ok).toBe(true);
    const parseOk = parseResult as ParseSuccess;

    const result = generatePairs(parseOk.participants);
    expect(result).not.toBeNull();
  });

  it('should generate valid pairings for a given complex configuration', () => {
    const parseResult = parseParticipantsText(`
      Alice !Brian !Claire
      Brian !Alice !Claire
      Claire !Brian !Alice
      Ethan !Fiona !Grace !Hannah !Ivy !Jack !Kyle
      Fiona !Ethan !Grace !Hannah !Ivy !Jack !Kyle
      Grace !Fiona !Ethan !Hannah !Ivy !Jack !Kyle
      Hannah !Fiona !Grace !Ethan !Ivy !Jack !Kyle
      Ivy !Fiona !Grace !Hannah !Ethan !Jack !Kyle
      Kyle !Fiona !Grace !Hannah !Ethan !Jack !Ivy
      Logan !Sophie
      Sophie !Logan
      Matthew !Nina !Olivia !Paige !Quinn !Ryan
      Nina !Matthew !Olivia !Paige !Quinn !Ryan
      Olivia !Nina !Matthew !Paige !Quinn !Ryan
      Paige !Nina !Olivia !Matthew !Quinn !Ryan
      Jack !Fiona !Grace !Hannah !Ethan !Ivy !Kyle
      Quinn !Matthew !Nina !Olivia !Paige !Ryan
      Ryan !Quinn !Matthew !Nina !Olivia !Paige
    `);

    expect(parseResult.ok).toBe(true);
    const parseOk = parseResult as ParseSuccess;

    for (let t = 0; t < 100; t++) {
      const generationResult = generatePairs(parseOk.participants);

      expect(generationResult).not.toBeNull();
      const {pairings} = generationResult as GeneratedPairs;

      // Verify each participant gives and receives exactly once
      const givers = new Set(pairings.map(p => p.giver.id));
      const receivers = new Set(pairings.map(p => p.receiver.id));
      expect(givers.size).toBe(Object.keys(parseOk.participants).length);
      expect(receivers.size).toBe(Object.keys(parseOk.participants).length);

      // Verify no self-assignments
      for (const {giver, receiver} of pairings) {
        expect(giver.id).not.toBe(receiver.id);
      }

      // Verify all MUST NOT rules are respected
      for (const {giver, receiver} of pairings) {
        const participant = parseOk.participants[giver.id];
        const mustNotRules = participant.rules.filter(r => r.type === 'mustNot');
        
        for (const rule of mustNotRules) {
          expect(receiver.id).not.toBe(rule.targetParticipantId);
        }
      }

      // Verify all MUST rules are respected
      for (const {giver, receiver} of pairings) {
        const participant = parseOk.participants[giver.id];
        const mustRules = participant.rules.filter(r => r.type === 'must');

        for (const rule of mustRules) {
          expect(receiver.id).toBe(rule.targetParticipantId);
        }
      }
    }
  });
});

describe('group exclusions', () => {
  const groups = { smith: { id: 'smith', name: 'Smith family' }, jones: { id: 'jones', name: 'Jones' } };
  const people = (spec: Record<string, string | undefined>): Record<string, Participant> =>
    Object.fromEntries(Object.entries(spec).map(([name, groupId]) => [name, { id: name, name, groupId, rules: [] }]));

  it('should never pair people from the same group', () => {
    const participants = people({
      A: 'smith', B: 'smith', C: 'smith',
      D: 'jones', E: 'jones',
      F: undefined, G: undefined,
    });

    for (let t = 0; t < 200; t++) {
      const result = generatePairs(participants);
      expect(result).not.toBeNull();
      for (const { giver, receiver } of result!.pairings) {
        expect(giver.id).not.toBe(receiver.id);
        const giverGroup = participants[giver.id].groupId;
        if (giverGroup) {
          expect(participants[receiver.id].groupId).not.toBe(giverGroup);
        }
      }
    }
  });

  it('should combine groups with = and ! rules', () => {
    const participants = people({ A: 'smith', B: 'smith', C: undefined, D: undefined, E: undefined });
    participants.A.rules = [{ type: 'must', targetParticipantId: 'C' }];
    participants.B.rules = [{ type: 'mustNot', targetParticipantId: 'D' }];

    for (let t = 0; t < 100; t++) {
      const result = generatePairs(participants);
      expect(result).not.toBeNull();
      const receiverOf = Object.fromEntries(result!.pairings.map(p => [p.giver.id, p.receiver.id]));
      expect(receiverOf.A).toBe('C');
      expect(['A', 'B', 'D']).not.toContain(receiverOf.B);
      expect(receiverOf.D).not.toBe('B');
    }
  });

  it('should allow a group of exactly half the participants', () => {
    const participants = people({ A: 'smith', B: 'smith', C: undefined, D: undefined });
    expect(validateParticipants(participants, groups)).toBeNull();
    expect(generatePairs(participants)).not.toBeNull();
  });

  it('should reject a group holding more than half the participants', () => {
    const participants = people({ A: 'smith', B: 'smith', C: undefined });
    expect(validateParticipants(participants, groups)).toEqual({
      key: 'errors.groupTooLarge',
      values: { group: 'Smith family', count: '2', total: '3' },
    });
    expect(generatePairs(participants)).toBeNull();
  });

  it('should reject a = rule inside the same group', () => {
    const participants = people({ A: 'smith', B: 'smith', C: undefined, D: undefined });
    participants.A.rules = [{ type: 'must', targetParticipantId: 'B' }];
    expect(validateParticipants(participants, groups)).toEqual({
      key: 'errors.mustRuleInGroup',
      values: { name: 'A', target: 'B' },
    });
  });

  it('should name the participant left without valid receivers', () => {
    const participants = people({ A: 'smith', B: 'smith', C: undefined, D: undefined });
    participants.A.rules = [
      { type: 'mustNot', targetParticipantId: 'C' },
      { type: 'mustNot', targetParticipantId: 'D' },
    ];
    expect(validateParticipants(participants, groups)).toEqual({
      key: 'errors.noValidReceivers',
      values: { name: 'A' },
    });
  });

  it('should reject "#" in names', () => {
    expect(validateParticipants(people({ 'A#1': undefined, B: undefined }))?.key).toBe('errors.hashInName');
  });

  it('should keep the generation hash unchanged for participants without a group', () => {
    const participants = people({ A: undefined, B: undefined });
    expect(generateGenerationHash(participants)).toBe(
      JSON.stringify(Object.values(participants).map(p => ({ rules: p.rules, hint: p.hint })))
    );
    expect(generateGenerationHash(people({ A: 'smith', B: undefined })))
      .not.toBe(generateGenerationHash(participants));
  });
});

describe('mutual "prevent a pairing"', () => {
  const people = (...names: string[]): Record<string, Participant> =>
    Object.fromEntries(names.map(name => [name, { id: name, name, rules: [] }]));

  it('should treat a one-way rule saved by older versions as working both ways', () => {
    const participants = people('A', 'B', 'C', 'D');
    participants.A.rules = [{ type: 'mustNot', targetParticipantId: 'C' }];

    expect(isPrevented(participants.A, participants.C)).toBe(true);
    expect(isPrevented(participants.C, participants.A)).toBe(true);

    for (let t = 0; t < 200; t++) {
      const result = generatePairs(participants);
      expect(result).not.toBeNull();
      const receiverOf = Object.fromEntries(result!.pairings.map(p => [p.giver.id, p.receiver.id]));
      expect(receiverOf.A).not.toBe('C');
      expect(receiverOf.C).not.toBe('A');
    }
  });

  it('should keep the generation hash of one-way rules unchanged', () => {
    const participants = people('A', 'B', 'C');
    participants.A.rules = [{ type: 'mustNot', targetParticipantId: 'C' }];
    expect(generateGenerationHash(participants)).toBe(
      JSON.stringify(Object.values(participants).map(p => ({ rules: p.rules, hint: p.hint })))
    );
  });

  it('should reject a one-way rule that conflicts with a = rule in the other direction', () => {
    const participants = people('A', 'B', 'C');
    participants.A.rules = [{ type: 'mustNot', targetParticipantId: 'C' }];
    participants.C.rules = [{ type: 'must', targetParticipantId: 'A' }];

    expect(validateParticipants(participants)).toEqual({
      key: 'errors.preventConflictsWithForce',
      values: { name: 'A', target: 'C' },
    });
    expect(generatePairs(participants)).toBeNull();
  });
});

describe('rule interactions', () => {
  const groups = { smith: { id: 'smith', name: 'Smith' }, jones: { id: 'jones', name: 'Jones' } };
  const people = (spec: Record<string, string | undefined>): Record<string, Participant> =>
    Object.fromEntries(Object.entries(spec).map(([name, groupId]) => [name, { id: name, name, groupId, rules: [] }]));

  it('should reject a force within the same group', () => {
    const participants = people({ A: 'smith', B: 'smith', C: undefined, D: undefined });
    participants.A.rules = [{ type: 'must', targetParticipantId: 'B' }];

    expect(validateParticipants(participants, groups)).toEqual({
      key: 'errors.mustRuleInGroup',
      values: { name: 'A', target: 'B' },
    });
    expect(generatePairs(participants)).toBeNull();
  });

  it('should allow a force across groups while groups still apply to everyone else', () => {
    const participants = people({ A: 'smith', B: 'smith', C: 'smith', D: 'jones', E: 'jones', F: 'jones' });
    participants.A.rules = [{ type: 'must', targetParticipantId: 'D' }];

    expect(validateParticipants(participants, groups)).toBeNull();

    for (let t = 0; t < 200; t++) {
      const result = generatePairs(participants);
      expect(result).not.toBeNull();

      for (const { giver, receiver } of result!.pairings) {
        if (giver.id === 'A') {
          expect(receiver.id).toBe('D');
        }
        expect(participants[receiver.id].groupId).not.toBe(participants[giver.id].groupId);
      }
    }
  });

  it('should reject a force and a prevent on the same pair, in either direction', () => {
    const sameDirection = people({ A: undefined, B: undefined, C: undefined });
    sameDirection.A.rules = [
      { type: 'must', targetParticipantId: 'C' },
      { type: 'mustNot', targetParticipantId: 'C' },
    ];
    expect(validateParticipants(sameDirection)).toEqual({
      key: 'errors.conflictingRules',
      values: { name: 'A' },
    });
    expect(generatePairs(sameDirection)).toBeNull();

    const oppositeDirection = people({ A: undefined, B: undefined, C: undefined });
    oppositeDirection.A.rules = [{ type: 'must', targetParticipantId: 'C' }];
    oppositeDirection.C.rules = [{ type: 'mustNot', targetParticipantId: 'A' }];
    expect(validateParticipants(oppositeDirection)?.key).toBe('errors.preventConflictsWithForce');
    expect(generatePairs(oppositeDirection)).toBeNull();
  });

  it('should reject two people forced to give to the same receiver', () => {
    const participants = people({ A: undefined, B: undefined, C: undefined, D: undefined });
    participants.A.rules = [{ type: 'must', targetParticipantId: 'C' }];
    participants.B.rules = [{ type: 'must', targetParticipantId: 'C' }];

    expect(validateParticipants(participants)?.key).toBe('errors.noValidReceivers');
    expect(generatePairs(participants)).toBeNull();
  });

  it('should name the person whose only options are taken by forced pairs', () => {
    // C can't give to A (prevent) or to B and D (both forced to others' gifts)
    const participants = people({ A: undefined, B: undefined, C: undefined, D: undefined });
    participants.A.rules = [{ type: 'must', targetParticipantId: 'B' }];
    participants.B.rules = [{ type: 'must', targetParticipantId: 'D' }];
    participants.C.rules = [{ type: 'mustNot', targetParticipantId: 'A' }];

    expect(validateParticipants(participants)).toEqual({
      key: 'errors.noValidReceivers',
      values: { name: 'C' },
    });
    expect(generatePairs(participants)).toBeNull();
  });

  it('should apply prevent rules both ways, whichever side stores them', () => {
    for (const [holder, other] of [['D', 'E'], ['E', 'D']]) {
      const participants = people({ A: undefined, B: undefined, C: undefined, D: undefined, E: undefined });
      participants[holder].rules = [{ type: 'mustNot', targetParticipantId: other }];

      for (let t = 0; t < 100; t++) {
        const result = generatePairs(participants);
        expect(result).not.toBeNull();
        const receiverOf = Object.fromEntries(result!.pairings.map(p => [p.giver.id, p.receiver.id]));
        expect(receiverOf.D).not.toBe('E');
        expect(receiverOf.E).not.toBe('D');
      }
    }
  });
});
