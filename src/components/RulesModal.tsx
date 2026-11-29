import { useState, useEffect } from "react";
import { X, Plus, Link, LinkBreak } from "@phosphor-icons/react";
import { Groups, Participant, Rule } from '../types';
import { useTranslation } from 'react-i18next';
import { produce } from "immer";

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  participantId: string;
  participants: Record<string, Participant>;
  groups: Groups;
  onChangeParticipants: (newParticipants: Record<string, Participant>) => void;
}

export function RulesModal({
  isOpen,
  onClose,
  participantId,
  participants,
  groups,
  onChangeParticipants,
}: RulesModalProps) {
  const { t } = useTranslation();
  const participant = participants[participantId];

  // "Prevent a pairing" works both ways, so also show the ones other people set against this participant
  const [mirroredIds] = useState(() => new Set(
    Object.values(participants)
      .filter(p => p.id !== participantId
        && p.rules.some(r => r.type === 'mustNot' && r.targetParticipantId === participantId)
        && !participant.rules.some(r => r.type === 'mustNot' && r.targetParticipantId === p.id))
      .map(p => p.id)
  ));
  const [initialRules] = useState<Rule[]>(() => [
    ...participant.rules,
    ...[...mirroredIds].map(id => ({ type: 'mustNot' as const, targetParticipantId: id })),
  ]);

  const [localRules, setLocalRules] = useState<Rule[]>(initialRules);
  const [localHint, setLocalHint] = useState<string>(participant.hint || '');
  const [localGroupId, setLocalGroupId] = useState<string>(
    participant.groupId && groups[participant.groupId] ? participant.groupId : ''
  );
  const [saveError, setSaveError] = useState<{ key: string; values: Record<string, string> } | null>(null);

  // Add escape key handler
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => {
        document.removeEventListener('keydown', handleEscape);
      };
    }
  }, [isOpen, onClose]);

  const addRule = (type: 'must' | 'mustNot') => {
    setLocalRules([...localRules, { type, targetParticipantId: '' }]);
  };

  const updateRule = (index: number, targetParticipantId: string) => {
    setLocalRules(localRules.map((rule, i) => i === index ? { ...rule, targetParticipantId } : rule));
    setSaveError(null);
  };

  const removeRule = (index: number) => {
    setLocalRules(localRules.filter((_, i) => i !== index));
    setSaveError(null);
  };

  const mustNotTargets = (rules: Rule[]) => new Set(
    rules.filter(r => r.type === 'mustNot' && r.targetParticipantId).map(r => r.targetParticipantId)
  );

  const handleSave = () => {
    const before = mustNotTargets(initialRules);
    const after = mustNotTargets(localRules);
    const added = [...after].filter(id => !before.has(id));
    const removed = [...before].filter(id => !after.has(id));

    // Preventing A and C conflicts with C being forced to give to A
    const conflict = added.find(id => participants[id].rules.some(r => r.type === 'must' && r.targetParticipantId === participantId));
    if (conflict) {
      setSaveError({ key: 'errors.preventConflictsWithForce', values: { name: participant.name, target: participants[conflict].name } });
      return;
    }

    onChangeParticipants(produce(participants, draft => {
      // Rules shown only because the other person set them stay stored on that person
      draft[participantId].rules = localRules.filter(r => !(r.type === 'mustNot' && mirroredIds.has(r.targetParticipantId)));
      draft[participantId].hint = localHint || undefined;
      draft[participantId].groupId = localGroupId || undefined;

      for (const id of added) {
        if (!draft[id].rules.some(r => r.type === 'mustNot' && r.targetParticipantId === participantId)) {
          draft[id].rules.push({ type: 'mustNot', targetParticipantId: participantId });
        }
      }

      for (const id of removed) {
        draft[id].rules = draft[id].rules.filter(r => !(r.type === 'mustNot' && r.targetParticipantId === participantId));
      }
    }));
    onClose();
  };

  const hasMustRule = localRules.some(rule => rule.type === 'must');
  const hasMustNotRule = localRules.some(rule => rule.type === 'mustNot');

  if (!isOpen)
      return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-xl w-full">
        <h2 className="text-xl font-bold mb-4">
          {t('rules.title', { name: participant.name })}
        </h2>
        
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            {t('rules.hintLabel')}
          </label>
          <input
            type="text"
            value={localHint}
            onChange={(e) => setLocalHint(e.target.value)}
            placeholder={t('rules.hintPlaceholder')}
            className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        <div className="mb-6">
          <label htmlFor="participant-group" className="block text-sm font-medium text-gray-700 mb-2">
            {t('rules.groupLabel')}
          </label>
          <select
            id="participant-group"
            value={localGroupId}
            onChange={(e) => setLocalGroupId(e.target.value)}
            disabled={Object.keys(groups).length === 0}
            className="w-full p-2 border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
          >
            <option value="">{t('rules.noGroup')}</option>
            {Object.values(groups).map(group => (
              <option key={group.id} value={group.id}>{group.name}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500">
            {Object.keys(groups).length === 0 ? t('rules.noGroupsYet') : t('rules.groupHelp')}
          </p>
        </div>

        <div className="space-y-4 mb-6">
          {localRules.map((rule, index) => (
            <div key={index} className="flex gap-2 items-center">
              <span>
                {rule.type === 'must' 
                  ? t('rules.mustBePairedWith')
                  : t('rules.mustNotBePairedWith')
                }
              </span>
              <select
                value={rule.targetParticipantId}
                onChange={(e) => updateRule(index, e.target.value)}
                className="flex-1 p-2 border rounded"
              >
                <option value="">{t('rules.selectParticipant')}</option>
                {Object.values(participants)
                  .filter(p => p.id !== participantId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))
                }
              </select>
              <button
                onClick={() => removeRule(index)}
                className="p-2 text-red-500 hover:text-red-700"
                aria-label={t('rules.removeRule')}
              >
                <X size={20} weight="bold" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-2 mb-6">
          <button
            onClick={() => addRule('must')}
            disabled={hasMustNotRule}
            className={`flex-1 p-2 rounded flex items-center justify-center gap-2
              ${hasMustNotRule 
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-blue-500 hover:bg-blue-600'} text-white`}
          >
            <Link size={20} />
            {t('rules.addMustRule')}
          </button>
          <button
            onClick={() => addRule('mustNot')}
            disabled={hasMustRule}
            className={`flex-1 p-2 rounded flex items-center justify-center gap-2
              ${hasMustRule 
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-red-500 hover:bg-red-600'} text-white`}
          >
            <LinkBreak size={20} />
            {t('rules.addMustNotRule')}
          </button>
        </div>

        {saveError && (
          <div className="bg-red-100 text-red-700 text-sm p-2 rounded mb-4">
            {t(saveError.key as any, saveError.values)}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            {t('rules.cancel')}
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
          >
            {t('rules.saveRules')}
          </button>
        </div>
      </div>
    </div>
  );
} 