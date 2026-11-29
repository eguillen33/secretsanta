import { describe, it, expect } from 'vitest';

import { parseParticipantsText, formatParticipantText } from './parseParticipants';
import { Groups, Participant } from '../types';

describe('parseParticipantsText', () => {
  it('should parse basic participant list', () => {
    const input = `
      Alice
      Bob
      Charlie
    `;

    const result = parseParticipantsText(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const participants = Object.values(result.participants);
    expect(participants).toHaveLength(3);
    expect(participants.map(p => p.name)).toEqual(['Alice', 'Bob', 'Charlie']);
    expect(participants.every(p => p.rules.length === 0)).toBe(true);
  });

  it('should parse participants with hints', () => {
    const input = `
      Alice (likes cats)
      Bob (allergic to chocolate)
      Charlie
    `;

    const result = parseParticipantsText(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const participants = Object.values(result.participants);
    expect(participants).toHaveLength(3);
    expect(participants.find(p => p.name === 'Alice')?.hint).toBe('likes cats');
    expect(participants.find(p => p.name === 'Bob')?.hint).toBe('allergic to chocolate');
    expect(participants.find(p => p.name === 'Charlie')?.hint).toBeUndefined();
  });

  it('should parse participants with rules', () => {
    const input = `
      Alice =Bob !Charlie
      Bob =Alice
      Charlie !Alice
    `;

    const result = parseParticipantsText(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const participants = Object.values(result.participants);
    const alice = participants.find(p => p.name === 'Alice');
    const bob = participants.find(p => p.name === 'Bob');
    const charlie = participants.find(p => p.name === 'Charlie');

    expect(alice?.rules).toHaveLength(2);
    expect(bob?.rules).toHaveLength(1);
    expect(charlie?.rules).toHaveLength(1);

    expect(alice?.rules[0]).toEqual({
      type: 'must',
      targetParticipantId: bob?.id
    });
    expect(alice?.rules[1]).toEqual({
      type: 'mustNot',
      targetParticipantId: charlie?.id
    });
  });

  it('should handle empty lines', () => {
    const input = `
      Alice

      Bob

      Charlie
    `;

    const result = parseParticipantsText(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const participants = Object.values(result.participants);
    expect(participants).toHaveLength(3);
  });

  it('should detect duplicate names', () => {
    const input = `
      Alice
      Bob
      Alice
    `;

    const result = parseParticipantsText(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.key).toBe('errors.duplicateName');
    expect(result.values?.name).toBe('Alice');
  });

  it('should detect unknown participants in rules', () => {
    const input = `
      Alice =Bob
      Bob !David
    `;

    const result = parseParticipantsText(input);
    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.key).toBe('errors.unknownParticipant');
    expect(result.values?.name).toBe('David');
  });

  it('should preserve existing IDs when provided', () => {
    const existingParticipants: Record<string, Participant> = {
      'Alice': {
        id: 'existing-alice-id',
        name: 'Alice',
        rules: []
      }
    };

    const input = `
      Alice
      Bob
    `;

    const result = parseParticipantsText(input, existingParticipants);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const alice = Object.values(result.participants).find(p => p.name === 'Alice');
    expect(alice?.id).toBe('existing-alice-id');
  });
  it('should parse a group after the hint and before rules', () => {
    const input = `
      Alice (likes cats) #Smith family !Carl
      Bob #  smith FAMILY
      Carl
    `;

    const result = parseParticipantsText(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const participants = Object.values(result.participants);
    const alice = participants.find(p => p.name === 'Alice');
    const bob = participants.find(p => p.name === 'Bob');
    const carl = participants.find(p => p.name === 'Carl');

    expect(alice?.hint).toBe('likes cats');
    expect(alice?.groupId).toBeDefined();
    expect(bob?.groupId).toBe(alice?.groupId);
    expect(carl?.groupId).toBeUndefined();
    expect(alice?.rules).toEqual([{ type: 'mustNot', targetParticipantId: carl?.id }]);

    // The group didn't exist, so it was created once with the first spelling
    expect(Object.values(result.groups)).toEqual([{ id: alice?.groupId, name: 'Smith family' }]);
    expect(result.createdGroupIds).toEqual([alice?.groupId]);
  });

  it('should reuse an existing group, matching its name case-insensitively', () => {
    const groups: Groups = { g1: { id: 'g1', name: 'Smith family' } };
    const result = parseParticipantsText('Alice #SMITH FAMILY \nBob', undefined, groups);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(Object.values(result.participants).find(p => p.name === 'Alice')?.groupId).toBe('g1');
    expect(result.groups).toEqual(groups);
    expect(result.createdGroupIds).toEqual([]);
  });

  it('should end the name at "#"', () => {
    const result = parseParticipantsText('Alice#Smith\nBob');
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const alice = Object.values(result.participants).find(p => p.name === 'Alice');
    expect(result.groups[alice!.groupId!].name).toBe('Smith');
  });

  it('should ignore an empty group', () => {
    const result = parseParticipantsText('Alice # !Bob\nBob');
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const alice = Object.values(result.participants).find(p => p.name === 'Alice');
    expect(alice?.groupId).toBeUndefined();
    expect(alice?.rules).toHaveLength(1);
    expect(result.groups).toEqual({});
  });

  it('should reject someone in two groups', () => {
    const result = parseParticipantsText('Alice\nBob #Smith #Jones');
    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.line).toBe(2);
    expect(result.key).toBe('errors.multipleGroups');
    expect(result.values?.name).toBe('Bob');
  });

  it('should reject a "=" rule inside the same group', () => {
    const result = parseParticipantsText('Alice #Smith =Bob\nBob # smith\nCarl\nDana');
    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.line).toBe(1);
    expect(result.key).toBe('errors.mustRuleInGroup');
    expect(result.values).toEqual({ name: 'Alice', target: 'Bob' });
  });

  it('should make one "!" rule work both ways', () => {
    const result = parseParticipantsText('Alice !Carl\nBob\nCarl');
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const participants = Object.values(result.participants);
    const alice = participants.find(p => p.name === 'Alice')!;
    const carl = participants.find(p => p.name === 'Carl')!;
    expect(alice.rules).toEqual([{ type: 'mustNot', targetParticipantId: carl.id }]);
    expect(carl.rules).toEqual([{ type: 'mustNot', targetParticipantId: alice.id }]);
  });

  it('should not duplicate "!" rules written on both sides', () => {
    const result = parseParticipantsText('Alice !Carl\nCarl !Alice');
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    for (const participant of Object.values(result.participants)) {
      expect(participant.rules).toHaveLength(1);
    }
  });

  it('should reject a "!" rule that conflicts with a "=" rule in the other direction', () => {
    const result = parseParticipantsText('Alice !Carl\nBob\nCarl =Alice');
    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.line).toBe(1);
    expect(result.key).toBe('errors.preventConflictsWithForce');
    expect(result.values).toEqual({ name: 'Alice', target: 'Carl' });
  });
});

describe('formatParticipantText', () => {
  it('should format participants back to text', () => {
    const participants: Record<string, Participant> = {
      'id1': {
        id: 'id1',
        name: 'Alice',
        hint: 'likes cats',
        rules: [
          { type: 'must', targetParticipantId: 'id2' },
          { type: 'mustNot', targetParticipantId: 'id3' }
        ]
      },
      'id2': {
        id: 'id2',
        name: 'Bob',
        rules: []
      },
      'id3': {
        id: 'id3',
        name: 'Charlie',
        rules: []
      }
    };

    const result = formatParticipantText(participants);
    expect(result).toBe(
      'Alice (likes cats) =Bob !Charlie\n' +
      'Bob\n' +
      'Charlie\n'
    );
  });

  it('should format groups between the hint and rules', () => {
    const groups: Groups = { g1: { id: 'g1', name: 'Smith family' } };
    const participants: Record<string, Participant> = {
      'id1': { id: 'id1', name: 'Alice', hint: 'likes cats', groupId: 'g1', rules: [{ type: 'mustNot', targetParticipantId: 'id2' }] },
      'id2': { id: 'id2', name: 'Carl', rules: [] },
    };

    const text = formatParticipantText(participants, groups);
    expect(text).toBe('Alice (likes cats) #Smith family !Carl\nCarl\n');

    const reparsed = parseParticipantsText(text, undefined, groups);
    expect(reparsed.ok).toBe(true);
    if (!reparsed.ok) return;
    expect(Object.values(reparsed.participants).find(p => p.name === 'Alice')?.groupId).toBe('g1');
  });

  it('should write each mutual "!" rule once', () => {
    const participants: Record<string, Participant> = {
      'id1': { id: 'id1', name: 'Alice', rules: [{ type: 'mustNot', targetParticipantId: 'id2' }] },
      'id2': { id: 'id2', name: 'Carl', rules: [{ type: 'mustNot', targetParticipantId: 'id1' }] },
      'id3': { id: 'id3', name: 'Dana', rules: [{ type: 'mustNot', targetParticipantId: 'id1' }] },
    };

    expect(formatParticipantText(participants)).toBe('Alice !Carl\nCarl\nDana !Alice\n');
  });
});
