'use client';

import { useState } from 'react';
import { FolderPlus, Plus, Tag, X } from 'lucide-react';
import { MAX_PROJECT_TAGS, normalizeSingleTag, normalizeTags } from '@/lib/catalog/tags';
import type { CreateProjectGroupInput, ProjectGroupDTO } from '@/lib/repository/types';
import { cn } from '@/lib/utils';
import { Button, Input, Label, Select } from '@/components/ui/primitives';

export const GROUP_COLOR_PRESETS = [
  '#F59E0B',
  '#06B6D4',
  '#10B981',
  '#8B5CF6',
  '#EF4444',
  '#EC4899',
];

interface GroupTagPickerProps {
  groups: ProjectGroupDTO[];
  groupId: string | null;
  onGroupChange: (groupId: string | null) => void;
  tags: string[];
  onTagsChange: (tags: string[]) => void;
  existingTags?: string[];
  onCreateGroup?: (input: CreateProjectGroupInput) => Promise<ProjectGroupDTO>;
}

export function GroupTagPicker({
  groups,
  groupId,
  onGroupChange,
  tags,
  onTagsChange,
  existingTags = [],
  onCreateGroup,
}: GroupTagPickerProps) {
  const [tagDraft, setTagDraft] = useState('');
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupColor, setNewGroupColor] = useState(GROUP_COLOR_PRESETS[0]!);
  const [groupSaving, setGroupSaving] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);

  const selectedGroup = groups.find((g) => g.id === groupId) ?? null;

  const addTagsFromText = (rawText: string) => {
    const parts = rawText
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    onTagsChange(normalizeTags([...tags, ...parts]));
    setTagDraft('');
  };

  const removeTag = (tagToRemove: string) => {
    onTagsChange(tags.filter((t) => t !== tagToRemove));
  };

  const suggestions = existingTags
    .map(normalizeSingleTag)
    .filter((t) => t && !tags.includes(t))
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .slice(0, 8);

  const handleQuickCreateGroup = async () => {
    if (!onCreateGroup) return;
    const trimmed = newGroupName.trim();
    if (trimmed.length < 2) {
      setGroupError('Grup adı en az 2 karakter olmalıdır.');
      return;
    }
    setGroupSaving(true);
    setGroupError(null);
    try {
      const created = await onCreateGroup({ name: trimmed, colorHex: newGroupColor });
      onGroupChange(created.id);
      setNewGroupName('');
      setCreatingGroup(false);
    } catch (err) {
      setGroupError(err instanceof Error ? err.message : 'Grup oluşturulamadı.');
    } finally {
      setGroupSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="project-group-select" className="flex items-center gap-1.5">
            {selectedGroup ? (
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: selectedGroup.colorHex }}
              />
            ) : null}
            Koleksiyon / Grup
          </Label>
          {onCreateGroup ? (
            <button
              type="button"
              onClick={() => {
                setCreatingGroup((prev) => !prev);
                setGroupError(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-400 hover:text-amber-300"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              {creatingGroup ? 'Vazgeç' : '+ Yeni Grup'}
            </button>
          ) : null}
        </div>

        <Select
          id="project-group-select"
          value={groupId ?? ''}
          onChange={(e) => onGroupChange(e.target.value || null)}
        >
          <option value="">Grupsuz</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>

        {creatingGroup && onCreateGroup ? (
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Örn. Kahve Seti"
                aria-label="Yeni grup adı"
                className="flex-1 min-w-[160px]"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleQuickCreateGroup();
                  }
                }}
              />
              <Button
                type="button"
                size="sm"
                disabled={groupSaving}
                onClick={() => void handleQuickCreateGroup()}
              >
                {groupSaving ? 'Ekleniyor...' : 'Ekle'}
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-500">Renk:</span>
              {GROUP_COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Grup rengi ${hex}`}
                  onClick={() => setNewGroupColor(hex)}
                  className={cn(
                    'h-5 w-5 rounded-full border-2 transition-transform',
                    newGroupColor === hex ? 'scale-110 border-zinc-100' : 'border-transparent',
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            {groupError ? <p className="text-xs text-red-400">{groupError}</p> : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="project-tags-input" className="flex items-center gap-1.5">
            <Tag className="h-3.5 w-3.5 text-zinc-400" />
            Etiketler
          </Label>
          <span className="text-[11px] text-zinc-500">
            {tags.length}/{MAX_PROJECT_TAGS}
          </span>
        </div>

        <div className="flex gap-2">
          <Input
            id="project-tags-input"
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            placeholder="kahve, hediyelik (Enter veya virgül)"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                addTagsFromText(tagDraft);
              }
            }}
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => addTagsFromText(tagDraft)}
            disabled={!tagDraft.trim() || tags.length >= MAX_PROJECT_TAGS}
          >
            <Plus className="h-3.5 w-3.5" />
            Ekle
          </Button>
        </div>

        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-200"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  aria-label={`${tag} etiketini kaldır`}
                  className="text-amber-300/70 hover:text-amber-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : null}

        {suggestions.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] text-zinc-500">Öneriler:</span>
            {suggestions.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onTagsChange(normalizeTags([...tags, tag]))}
                className="rounded-full border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-200"
              >
                + #{tag}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
