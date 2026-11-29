import { useState } from 'react';
import { Plus, Trash } from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import { Group, Groups, Participant } from '../types';
import { countGroupMembers, createGroup, deleteGroup, renameGroup, validateGroupName } from '../utils/groups';

interface GroupsEditorProps {
  groups: Groups;
  participants: Record<string, Participant>;
  onChangeGroups: (groups: Groups) => void;
  onChangeParticipantsAndGroups: (participants: Record<string, Participant>, groups: Groups) => void;
}

export function GroupsEditor({ groups, participants, onChangeGroups, onChangeParticipantsAndGroups }: GroupsEditorProps) {
  const { t } = useTranslation();
  const [newName, setNewName] = useState('');
  const [newNameError, setNewNameError] = useState<string | null>(null);

  const handleCreate = () => {
    const error = validateGroupName(groups, newName);
    if (error) {
      setNewNameError(error);
      return;
    }

    onChangeGroups(createGroup(groups, newName).groups);
    setNewName('');
    setNewNameError(null);
  };

  const handleDelete = (groupId: string) => {
    const result = deleteGroup(participants, groups, groupId);
    onChangeParticipantsAndGroups(result.participants, result.groups);
  };

  return (
    <div className="space-y-4">
      <p className="mt-1 text-xs text-gray-500">
        {t('groups.help')}
      </p>

      {Object.keys(groups).length === 0 && (
        <p className="text-sm text-gray-500">{t('groups.empty')}</p>
      )}

      <div className="space-y-2">
        {Object.values(groups).map(group => (
          <GroupRow
            key={group.id}
            group={group}
            memberCount={countGroupMembers(participants, group.id)}
            validate={name => validateGroupName(groups, name, group.id)}
            onRename={name => onChangeGroups(renameGroup(groups, group.id, name))}
            onDelete={() => handleDelete(group.id)}
          />
        ))}
      </div>

      <form
        className="space-y-1"
        onSubmit={e => {
          e.preventDefault();
          handleCreate();
        }}
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={e => {
              setNewName(e.target.value);
              setNewNameError(null);
            }}
            placeholder={t('groups.newGroupPlaceholder')}
            aria-label={t('groups.newGroupPlaceholder')}
            className={`flex-1 min-w-0 p-2 border rounded ${newNameError ? 'border-red-500' : ''}`}
          />
          <button
            type="submit"
            className="px-3 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 flex items-center gap-2 flex-shrink-0"
          >
            <Plus className="h-4" weight="bold" />
            {t('groups.addGroup')}
          </button>
        </div>
        {newNameError && (
          <p className="text-sm text-red-700">{t(newNameError as any)}</p>
        )}
      </form>
    </div>
  );
}

interface GroupRowProps {
  group: Group;
  memberCount: number;
  validate: (name: string) => string | null;
  onRename: (name: string) => void;
  onDelete: () => void;
}

function GroupRow({ group, memberCount, validate, onRename, onDelete }: GroupRowProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(group.name);
  const [error, setError] = useState<string | null>(null);

  // Renames apply on blur or Enter; an invalid name reverts to the saved one
  const commit = () => {
    if (draft.trim() === group.name) {
      setDraft(group.name);
      setError(null);
      return;
    }

    const validationError = validate(draft);
    if (validationError) {
      setError(validationError);
      setDraft(group.name);
      return;
    }

    setError(null);
    onRename(draft);
  };

  return (
    <div className="space-y-1">
      <div className="flex gap-2 items-center">
        <input
          type="text"
          value={draft}
          onChange={e => {
            setDraft(e.target.value);
            setError(null);
          }}
          onBlur={commit}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              setDraft(group.name);
              setError(null);
            }
          }}
          aria-label={t('groups.renameGroup', { name: group.name })}
          className="flex-1 min-w-0 p-2 border rounded"
        />
        <span className="text-xs text-gray-500 flex-shrink-0">
          {t('groups.memberCount', { count: memberCount })}
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="px-2 sm:px-3 py-2 bg-red-500 text-white rounded hover:bg-red-600 flex-shrink-0"
          aria-label={t('groups.deleteGroup', { name: group.name })}
          title={t('groups.deleteGroup', { name: group.name })}
        >
          <Trash className="h-4" weight="bold" />
        </button>
      </div>
      {error && (
        <p className="text-sm text-red-700">{t(error as any)}</p>
      )}
    </div>
  );
}
