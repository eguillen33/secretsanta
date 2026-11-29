import { Groups, Participant, Rule } from "../types";

export interface ValidationError {
  key: string;
  values?: Record<string, string>;
}

export function checkRules(rules: Rule[]): string | null {
  const mustRules = rules.filter(r => r.type === 'must');
  if (mustRules.length > 1) {
    return 'errors.multipleMustRules';
  } else if (mustRules.length === 1) {
    if (rules.some(r => r.type === 'mustNot' && r.targetParticipantId === mustRules[0].targetParticipantId)) {
      return 'errors.conflictingRules';
    }
  }

  return null;
}

export function isSameGroup(a: Participant, b: Participant): boolean {
  return a.groupId !== undefined && a.groupId === b.groupId;
}

// "Prevent a pairing" works both ways, even for one-way rules saved by older versions
export function isPrevented(a: Participant, b: Participant): boolean {
  return a.rules.some(r => r.type === 'mustNot' && r.targetParticipantId === b.id)
    || b.rules.some(r => r.type === 'mustNot' && r.targetParticipantId === a.id);
}

export function generateGenerationHash(participants: Record<string, Participant>): string {
  // `groupId` is omitted from the JSON when unset, so hashes of group-less lists don't change
  return JSON.stringify(Object.values(participants).map(p => ({rules: p.rules, hint: p.hint, groupId: p.groupId})));
}

export type GeneratedPairs = {
  hash: string;
  pairings: {
    giver: {id: string; name: string};
    receiver: {id: string; name: string};
  }[];
};

function buildCandidateReceivers(participants: Record<string, Participant>): Map<string, Set<string>> {
  const participantIds = Object.keys(participants);
  const candidateReceivers = new Map<string, Set<string>>();

  for (const giverId of participantIds) {
    const giver = participants[giverId];

    // Start with all participants except self, same-group members and people preventing a pairing with the giver
    const candidates = new Set(participantIds.filter(id => {
      const receiver = participants[id];
      return id !== giverId
        && !isSameGroup(giver, receiver)
        && !receiver.rules.some(r => r.type === 'mustNot' && r.targetParticipantId === giverId);
    }));

    // Handle MUST rules
    const mustRule = giver.rules.find(r => r.type === 'must');
    if (mustRule) {
      // If there's a MUST rule, this is the only possible receiver (unless a mutual MUST NOT forbids it)
      const allowed = candidates.has(mustRule.targetParticipantId) || mustRule.targetParticipantId === giverId;
      candidates.clear();
      if (allowed) {
        candidates.add(mustRule.targetParticipantId);
      }
    } else {
      // Remove MUST NOT targets from candidates
      giver.rules
        .filter(r => r.type === 'mustNot')
        .forEach(r => candidates.delete(r.targetParticipantId));
    }

    candidateReceivers.set(giverId, candidates);
  }

  return candidateReceivers;
}

// Detects configurations that can never produce valid pairings
export function validateParticipants(participants: Record<string, Participant>, groups: Groups = {}): ValidationError | null {
  const list = Object.values(participants);

  for (const participant of list) {
    const ruleError = checkRules(participant.rules);
    if (ruleError) {
      return { key: ruleError, values: { name: participant.name } };
    }

    if (participant.name.includes('#')) {
      return { key: 'errors.hashInName', values: { name: participant.name } };
    }
  }

  // Each group member needs a receiver outside the group, so a group can hold at most half the participants
  const members = new Map<string, Participant[]>();
  for (const participant of list) {
    if (participant.groupId) {
      members.set(participant.groupId, [...(members.get(participant.groupId) ?? []), participant]);
    }
  }

  for (const [groupId, groupMembers] of members) {
    if (groupMembers.length * 2 > list.length) {
      return {
        key: 'errors.groupTooLarge',
        values: { group: groups[groupId]?.name ?? '', count: String(groupMembers.length), total: String(list.length) },
      };
    }
  }

  for (const participant of list) {
    const mustRule = participant.rules.find(r => r.type === 'must');
    const target = mustRule && participants[mustRule.targetParticipantId];
    if (target && isSameGroup(participant, target)) {
      return { key: 'errors.mustRuleInGroup', values: { name: participant.name, target: target.name } };
    }

    if (target && target.rules.some(r => r.type === 'mustNot' && r.targetParticipantId === participant.id)) {
      return { key: 'errors.preventConflictsWithForce', values: { name: target.name, target: participant.name } };
    }
  }

  // A forced receiver can't receive from anyone else, so remove them from every other giver's options
  const candidateReceivers = buildCandidateReceivers(participants);
  for (const participant of list) {
    const mustRule = participant.rules.find(r => r.type === 'must');
    if (!mustRule) continue;

    for (const [giverId, candidates] of candidateReceivers) {
      if (giverId !== participant.id) {
        candidates.delete(mustRule.targetParticipantId);
      }
    }
  }

  for (const [giverId, candidates] of candidateReceivers) {
    if (candidates.size === 0) {
      return { key: 'errors.noValidReceivers', values: { name: participants[giverId].name } };
    }
  }

  return null;
}

export function generatePairs(participants: Record<string, Participant>): GeneratedPairs | null {
  const participantIds = Object.keys(participants);

  if (participantIds.length < 2) {
    return null;
  }

  if (validateParticipants(participants)) {
    return null;
  }

  // Initialize candidate receivers for each giver
  const initialCandidateReceivers = buildCandidateReceivers(participants);

  // Find next giver with fewest options
  const findNextGiver = (candidateReceivers: Map<string, Set<string>>): string | null => {
    let minOptions = Infinity;
    let result: string | null = null;

    for (const [giverId, candidates] of candidateReceivers) {
      if (candidates.size < minOptions) {
        minOptions = candidates.size;
        result = giverId;
      }
    }

    return result;
  };

  pairingGenerations:
  for (let t = 0; t < 10; t++) {
    // Generate pairings
    const finalPairs = new Map<string, string>();
    const candidateReceivers = structuredClone(initialCandidateReceivers);

    while (candidateReceivers.size > 0) {
      const giverId = findNextGiver(candidateReceivers);
      if (!giverId) break;

      const candidates = candidateReceivers.get(giverId)!;
      if (candidates.size === 0) {
        continue pairingGenerations; // No valid receivers left for this giver
      }

      // Randomly select a receiver from candidates
      const receiverId = Array.from(candidates)[Math.floor(Math.random() * candidates.size)];
      finalPairs.set(giverId, receiverId);

      // Remove this receiver as an option for all remaining givers
      candidateReceivers.delete(giverId);
      for (const candidates of candidateReceivers.values()) {
        candidates.delete(receiverId);
      }
    }

    if (finalPairs.size !== participantIds.length) {
      continue pairingGenerations; // Not everyone got paired
    }

    const pairings = Array.from(finalPairs).map(([giverId, receiverId]) => ({
      giver: {
        id: giverId,
        name: participants[giverId].name
      },
      receiver: {
        id: receiverId,
        name: participants[receiverId].name
      }
    }));

    return {
      hash: generateGenerationHash(participants),
      pairings
    };
  }

  return null;
}
