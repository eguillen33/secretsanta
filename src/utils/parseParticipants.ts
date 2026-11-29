import { Groups, Participant, Rule } from '../types';
import { checkRules, isSameGroup } from './generatePairs';
import { createGroup, findGroupByName } from './groups';

export interface ParseSuccess {
  ok: true;
  participants: Record<string, Participant>;
  groups: Groups;
  // Groups that didn't exist yet and were created from "#Group"
  createdGroupIds: string[];
}

export interface ParseError {
  ok: false;
  line: number;
  key: string;
  values?: Record<string, string>;
}

export type ParseResult = ParseSuccess | ParseError;

export function formatParticipantText(participants: Record<string, Participant>, groups: Groups = {}): string {
  // "!" works both ways, so each prevented pair is written once
  const writtenPairs = new Set<string>();

  return Object.values(participants).map(participant => {
    const mustRules = participant.rules
      .filter(r => r.type === 'must')
      .map(r => `=${participants[r.targetParticipantId]?.name ?? ''}`);

    const mustNotRules = participant.rules
      .filter(r => r.type === 'mustNot')
      .filter(r => {
        const pair = [participant.id, r.targetParticipantId].sort().join('\n');
        if (writtenPairs.has(pair)) return false;
        writtenPairs.add(pair);
        return true;
      })
      .map(r => `!${participants[r.targetParticipantId]?.name ?? ''}`);

    const hintPart = participant.hint
      ? [`(${participant.hint})`]
      : [];

    const group = participant.groupId ? groups[participant.groupId]?.name : undefined;
    const groupPart = group
      ? [`#${group}`]
      : [];

    return `${[participant.name, ...hintPart, ...groupPart, ...mustRules, ...mustNotRules].join(' ')}\n`;
  }).join('');
}

const PAREN = /[!=(#]/;
const OPERATORS = ['!', '=', '#'];

export function parseParticipantsText(input: string, existingParticipants?: Record<string, Participant>, existingGroups: Groups = {}): ParseResult {
  let groups = existingGroups;
  const createdGroupIds: string[] = [];

  const lines = input.split('\n').map(line => line.trim());
  const result: Record<string, Participant> = {};
  const nameToId: Record<string, string> = {};

  const parsedLines: {
    line: number,
    name: string,
    hint?: string,
    group?: string,
    extra: string[],
  }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === '') continue;

    let splitIndex = PAREN.exec(line)?.index;

    const name = typeof splitIndex === 'number'
      ? line.slice(0, splitIndex).trim()
      : line.trim();

    let hint: string | undefined;
    if (typeof splitIndex === 'number' && line[splitIndex] === '(') {
      let depth = 1;
      let j = splitIndex + 1;

      while (depth > 0 && j < line.length) {
        if (line[j] === '(') depth++;
        if (line[j] === ')') depth--;
        j++;
      }

      hint = line.slice(splitIndex + 1, j - 1);
      splitIndex = j;
    }

    const remainingPart = line.slice(splitIndex);
    const parts = remainingPart
      .trim()
      .split(/([!=#])/)
      .map(part => part.trim())
      .filter(Boolean);

    if (!name) {
      return { ok: false, line: i + 1, key: 'errors.emptyName' };
    }

    // Pull out "#group" tokens; "!" and "=" rules stay in `extra`
    const lineGroups: string[] = [];
    const extra: string[] = [];
    for (let j = 0; j < parts.length; j++) {
      if (parts[j] !== '#') {
        extra.push(parts[j]);
        continue;
      }

      const value = parts[j + 1];
      if (value !== undefined && !OPERATORS.includes(value)) {
        lineGroups.push(value);
        j++;
      }
    }

    if (lineGroups.length > 1) {
      return {
        ok: false,
        line: i + 1,
        key: 'errors.multipleGroups',
        values: { name: name.trim() }
      };
    }

    parsedLines.push({
      line: i + 1,
      name: name.trim(),
      hint: hint?.trim(),
      group: lineGroups[0],
      extra
    });
  }

  // First pass: create participants and build name-to-id mapping
  for (const {line, name, hint, group} of parsedLines) {
    if (nameToId[name]) {
      return { 
        ok: false, 
        line,
        key: 'errors.duplicateName',
        values: { name } 
      };
    }

    const id = existingParticipants?.[name]?.id ?? crypto.randomUUID();
    nameToId[name] = id;
    result[id] = { id, name, hint, rules: [] };
    if (group) {
      // "#Group" picks an existing group by name, or creates it
      let groupId = findGroupByName(groups, group)?.id;
      if (!groupId) {
        const created = createGroup(groups, group);
        groups = created.groups;
        groupId = created.group.id;
        createdGroupIds.push(groupId);
      }
      result[id].groupId = groupId;
    }
  }

  // Second pass: process rules
  for (const {line, name, extra} of parsedLines) {
    const id = nameToId[name];
    const rules: Rule[] = [];

    for (let j = 0; j + 1 < extra.length; j += 2) {
      const targetName = extra[j + 1];
      if (!targetName) {
        continue;
      }

      const targetId = nameToId[targetName];
      if (!targetId) {
        return { 
          ok: false, 
          line,
          key: 'errors.unknownParticipant',
          values: { name: targetName } 
        };
      }

      rules.push({
        type: extra[j] === '=' ? 'must' : 'mustNot',
        targetParticipantId: targetId
      });
    }

    const validationError = checkRules(rules);
    if (validationError) {
      return {
        ok: false,
        line,
        key: validationError
      };
    }

    const mustRule = rules.find(r => r.type === 'must');
    if (mustRule && isSameGroup(result[id], result[mustRule.targetParticipantId])) {
      return {
        ok: false,
        line,
        key: 'errors.mustRuleInGroup',
        values: { name, target: result[mustRule.targetParticipantId].name }
      };
    }

    result[id].rules = rules;
  }

  // Third pass: "!" works both ways, so mirror each one
  for (const {line, name} of parsedLines) {
    const participant = result[nameToId[name]];

    for (const rule of participant.rules.filter(r => r.type === 'mustNot')) {
      const target = result[rule.targetParticipantId];
      if (target.id === participant.id) continue;

      if (target.rules.some(r => r.type === 'must' && r.targetParticipantId === participant.id)) {
        return {
          ok: false,
          line,
          key: 'errors.preventConflictsWithForce',
          values: { name, target: target.name }
        };
      }

      if (!target.rules.some(r => r.type === 'mustNot' && r.targetParticipantId === participant.id)) {
        target.rules.push({ type: 'mustNot', targetParticipantId: participant.id });
      }
    }
  }

  return { ok: true, participants: result, groups, createdGroupIds };
} 
