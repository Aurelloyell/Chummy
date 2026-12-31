import React, { useEffect, useMemo, useRef, useState } from 'react';
import { compileOverlayDesignCss } from '../../shared/overlayCssCompiler';
import { toOverlayWireSettings } from '../../shared/overlayWire';
import {
  DEFAULT_OVERLAY_DESIGN,
  DEFAULT_ROLE_STYLES,
  MAX_CUSTOM_USER_RULES,
  OVERLAY_THEMES,
  createCustomChatterRule
} from '../../shared/overlayPresets';
import { createDefaultElementAnimations } from '../../shared/animationPresets';
import {
  AnimationDesignConfig,
  AnimationElementKey,
  AnimationTrackKey,
  AppSettings,
  BadgeDesignConfig,
  BubbleDesignConfig,
  ChannelConfig,
  ChatMessage,
  ChatterRoleKey,
  CustomChatterRule,
  ElementAnimationsConfig,
  ElementTrackConfig,
  HighlightDesignConfig,
  OverlayDesignConfig,
  OverlaySettings,
  OverlayThemeId,
  Platform,
  RoleStyleRule,
  TypographyDesignConfig,
  VectorLayerConfig
} from '../../shared/types';
import { AnimationDesignerPanel } from './overlay/AnimationDesignerPanel';
import { BubbleDesignerPanel } from './overlay/BubbleDesignerPanel';
import { CssExportPanel } from './overlay/CssExportPanel';
import { RoleDesignerPanel } from './overlay/RoleDesignerPanel';
import { ThemesAndFiltersPanel } from './overlay/ThemesAndFiltersPanel';
import { TypographyAndEventsPanel } from './overlay/TypographyAndEventsPanel';
import { VectorDesignerPanel } from './overlay/VectorDesignerPanel';
import {
  buildOverlayPresetFile,
  parseOverlayPresetFile
} from './overlay/overlayPresetFile';

type DesignerTab = 'themes' | 'bubble' | 'animations' | 'roles' | 'vector' | 'typography' | 'css';

function isLegacyVectorConfigured(vector: VectorLayerConfig): boolean {
  const strip = (value: VectorLayerConfig) => {
    const { id: _id, ...rest } = value;
    return rest;
  };
  return (
    vector.enabled ||
    JSON.stringify(strip(vector)) !== JSON.stringify(strip(DEFAULT_OVERLAY_DESIGN.vector))
  );
}

function makeVectorId(existing: VectorLayerConfig[]): string {
  let index = existing.length + 1;
  let id = `ornament-${index}`;
  const used = new Set(existing.map((vector) => vector.id));
  while (used.has(id)) {
    index += 1;
    id = `ornament-${index}`;
  }
  return id;
}

interface ObsOverlayStudioProps {
  channels: ChannelConfig[];
  settings: AppSettings;
  onSaveOverlaySettings: (overlay: OverlaySettings) => Promise<void>;
  onSendTestMessage: (platform: Platform, eventType: ChatMessage['eventType']) => Promise<void>;
  onSendSampleBurst: () => Promise<void>;
}

const ObsOverlayStudioInner: React.FC<ObsOverlayStudioProps> = ({
  channels,
  settings,
  onSaveOverlaySettings,
  onSendTestMessage,
  onSendSampleBurst
}) => {
  const [designerTab, setDesignerTab] = useState<DesignerTab>('themes');
  const [urlMode, setUrlMode] = useState<'selected' | 'live' | 'all'>('selected');
  const [channelScope, setChannelScope] = useState<string>('all');
  const [draftOverlay, setDraftOverlay] = useState<OverlaySettings>(settings.overlay);
  const [autoApply, setAutoApply] = useState(true);
  const [previewBg, setPreviewBg] = useState<'checker' | 'dark' | 'chroma' | 'scene'>('checker');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [activeVectorId, setActiveVectorId] = useState<string>(
    settings.overlay.design.vector?.id ?? ''
  );

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const debounceRef = useRef<number | null>(null);
  const draftRef = useRef<OverlaySettings>(settings.overlay);
  const dirtyRef = useRef(false);
  const editVersionRef = useRef(0);
  const previewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    draftRef.current = draftOverlay;
  }, [draftOverlay]);

  useEffect(() => {
    // Do not let a slow save response clobber newer local edits.
    if (dirtyRef.current || debounceRef.current !== null) return;
    draftRef.current = settings.overlay;
    setDraftOverlay(settings.overlay);
  }, [settings.overlay]);

  useEffect(
    () => () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
      }
    },
    []
  );

  const vectorList = useMemo(() => {
    if (draftOverlay.design.vectors.length > 0) return draftOverlay.design.vectors;
    return isLegacyVectorConfigured(draftOverlay.design.vector)
      ? [draftOverlay.design.vector]
      : [];
  }, [draftOverlay.design.vectors, draftOverlay.design.vector]);

  useEffect(() => {
    if (vectorList.length === 0) {
      if (activeVectorId) setActiveVectorId('');
      return;
    }
    if (!vectorList.some((vector) => vector.id === activeVectorId)) {
      setActiveVectorId(vectorList[0].id);
    }
  }, [vectorList, activeVectorId]);

  const compiledCss = useMemo(
    () => compileOverlayDesignCss(draftOverlay.design),
    [draftOverlay.design]
  );

  const fullCss = useMemo(() => {
    const extra = draftOverlay.customCss?.trim()
      ? `\n\n/* Extra Custom CSS */\n${draftOverlay.customCss.trim()}`
      : '';
    return `${compiledCss}${extra}`;
  }, [compiledCss, draftOverlay.customCss]);

  // Keep preview iframe URL tied only to routing/channel filter so toggling options never causes reload races.
  const previewIframePath = useMemo(() => {
    const params = new URLSearchParams();
    if (urlMode !== 'selected') params.set('mode', urlMode);
    if (channelScope !== 'all') params.set('channels', channelScope);
    const qs = params.toString();
    return qs ? `/overlay?${qs}` : '/overlay';
  }, [urlMode, channelScope]);

  const overlayPath = useMemo(() => {
    const params = new URLSearchParams();
    if (urlMode !== 'selected') params.set('mode', urlMode);
    if (channelScope !== 'all') params.set('channels', channelScope);
    if (draftOverlay.direction !== 'bottom') params.set('direction', draftOverlay.direction);
    if (draftOverlay.maxMessages !== 50) params.set('max', String(draftOverlay.maxMessages));
    if (draftOverlay.fadeSeconds > 0) params.set('fade', String(draftOverlay.fadeSeconds));
    if (!draftOverlay.showPlatformBadge) params.set('hidePlatform', '1');
    if (!draftOverlay.showChannelTag) params.set('hideChannel', '1');
    if (!draftOverlay.showBadges) params.set('hideBadges', '1');
    if (draftOverlay.showTimestamps) params.set('showTime', '1');
    if (draftOverlay.showAvatars) params.set('showAvatars', '1');
    if (draftOverlay.platformBadgeStyle !== 'text') {
      params.set('badgeStyle', draftOverlay.platformBadgeStyle);
    }
    const qs = params.toString();
    return qs ? `/overlay?${qs}` : '/overlay';
  }, [urlMode, channelScope, draftOverlay]);

  const fullObsUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:4848';
    return `${origin}${overlayPath}`;
  }, [overlayPath]);

  function pushLivePreview(nextOverlay: OverlaySettings, compiledCssOverride?: string) {
    const nextCompiled = compiledCssOverride ?? compileOverlayDesignCss(nextOverlay.design);
    const nextExtra = nextOverlay.customCss?.trim()
      ? `\n\n/* Extra Custom CSS */\n${nextOverlay.customCss.trim()}`
      : '';
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: 'chummy_preview_update',
        overlay: toOverlayWireSettings(nextOverlay),
        compiledCss: `${nextCompiled}${nextExtra}`
      },
      window.location.origin
    );
  }

  function cancelPendingTrackPreview(restoreCurrent: boolean) {
    if (previewTimerRef.current === null) return;
    window.clearTimeout(previewTimerRef.current);
    previewTimerRef.current = null;
    if (restoreCurrent) pushLivePreview(draftRef.current);
  }

  function commitOverlayChange(nextOverlay: OverlaySettings) {
    cancelPendingTrackPreview(false);
    draftRef.current = nextOverlay;
    dirtyRef.current = true;
    editVersionRef.current += 1;
    setDraftOverlay(nextOverlay);
    pushLivePreview(nextOverlay);

    if (autoApply) {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
      debounceRef.current = window.setTimeout(() => {
        debounceRef.current = null;
        void saveNow(nextOverlay);
      }, 320);
    }
  }

  async function saveNow(overlayToSave: OverlaySettings = draftRef.current) {
    const versionAtStart = editVersionRef.current;
    setSaving(true);
    try {
      await onSaveOverlaySettings(overlayToSave);
      if (editVersionRef.current === versionAtStart) {
        dirtyRef.current = false;
        setStatusNotice('Saved to /overlay');
        setTimeout(() => setStatusNotice(null), 1800);
      }
    } catch (err) {
      setStatusNotice(err instanceof Error ? `Save failed: ${err.message}` : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  function updateOverlayPatch(patch: Partial<OverlaySettings>) {
    commitOverlayChange({ ...draftRef.current, ...patch });
  }

  function updateDesignPatch(patch: Partial<OverlayDesignConfig>) {
    const current = draftRef.current;
    commitOverlayChange({
      ...current,
      design: {
        ...current.design,
        ...patch
      }
    });
  }

  function updateBubblePatch(patch: Partial<BubbleDesignConfig>) {
    updateDesignPatch({
      bubble: { ...draftRef.current.design.bubble, ...patch }
    });
  }

  function updateTypographyPatch(patch: Partial<TypographyDesignConfig>) {
    updateDesignPatch({
      typography: { ...draftRef.current.design.typography, ...patch }
    });
  }

  function updateBadgesPatch(patch: Partial<BadgeDesignConfig>) {
    updateDesignPatch({
      badges: { ...draftRef.current.design.badges, ...patch }
    });
  }

  function updateVectorPatch(id: string, patch: Partial<VectorLayerConfig>) {
    const current = draftRef.current;
    if (current.design.vectors.length === 0) {
      if (current.design.vector.id === id) {
        updateDesignPatch({
          vector: { ...current.design.vector, ...patch }
        });
      }
      return;
    }
    updateDesignPatch({
      vectors: current.design.vectors.map((vector) =>
        vector.id === id ? { ...vector, ...patch } : vector
      )
    });
  }

  function addVector() {
    const current = draftRef.current;
    const base =
      current.design.vectors.length > 0
        ? current.design.vectors
        : isLegacyVectorConfigured(current.design.vector)
          ? [current.design.vector]
          : [];
    if (base.length >= 8) return;
    const id = makeVectorId(base);
    const nextVector: VectorLayerConfig = {
      ...structuredClone(DEFAULT_OVERLAY_DESIGN.vector),
      id,
      enabled: true,
      presetId: 'corner-bracket'
    };
    updateDesignPatch({ vectors: [...base, nextVector] });
    setActiveVectorId(id);
  }

  function removeVector(id: string) {
    const current = draftRef.current;
    const base =
      current.design.vectors.length > 0
        ? current.design.vectors
        : isLegacyVectorConfigured(current.design.vector)
          ? [current.design.vector]
          : [];
    const nextVectors = base.filter((vector) => vector.id !== id);
    if (nextVectors.length === 0) {
      updateDesignPatch({
        vectors: [],
        vector: structuredClone(DEFAULT_OVERLAY_DESIGN.vector)
      });
      setActiveVectorId('');
      return;
    }
    updateDesignPatch({ vectors: nextVectors });
    if (activeVectorId === id) setActiveVectorId(nextVectors[0].id);
  }

  function moveVector(id: string, direction: -1 | 1) {
    const current = draftRef.current;
    const base =
      current.design.vectors.length > 0
        ? current.design.vectors
        : isLegacyVectorConfigured(current.design.vector)
          ? [current.design.vector]
          : [];
    const index = base.findIndex((vector) => vector.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= base.length) return;
    const nextVectors = base.slice();
    const [moved] = nextVectors.splice(index, 1);
    nextVectors.splice(target, 0, moved);
    updateDesignPatch({ vectors: nextVectors });
  }

  function updateAnimPatch(patch: Partial<AnimationDesignConfig>) {
    const nextAnim = { ...draftRef.current.design.anim, ...patch };
    updateDesignPatch({
      animation: nextAnim.inAnimation,
      animationMs: nextAnim.inDurationMs,
      anim: nextAnim
    });
  }

  function updateHighlightPatch(patch: Partial<HighlightDesignConfig>) {
    const current = draftRef.current;
    const nextHighlight = { ...current.design.highlight, ...patch };
    updateDesignPatch({
      highlight: nextHighlight,
      anim: {
        ...current.design.anim,
        highlightEffect: nextHighlight.effect
      }
    });
  }

  function updateRoleRule(role: ChatterRoleKey, patch: Partial<RoleStyleRule>) {
    const current = draftRef.current;
    updateDesignPatch({
      roles: {
        ...current.design.roles,
        [role]: {
          ...current.design.roles[role],
          ...patch
        }
      }
    });
  }

  function resetAllRoles() {
    updateDesignPatch({
      roles: structuredClone(DEFAULT_ROLE_STYLES)
    });
  }

  function makeUserId(existing: CustomChatterRule[]): string {
    let index = existing.length + 1;
    let id = `user-${index}`;
    const used = new Set(existing.map((rule) => rule.id));
    while (used.has(id)) {
      index += 1;
      id = `user-${index}`;
    }
    return id;
  }

  function updateUserRule(id: string, patch: Partial<CustomChatterRule>) {
    const current = draftRef.current;
    updateDesignPatch({
      userRules: current.design.userRules.map((rule) =>
        rule.id === id ? { ...rule, ...patch } : rule
      )
    });
  }

  function addUserRule(): string | null {
    const current = draftRef.current;
    if (current.design.userRules.length >= MAX_CUSTOM_USER_RULES) return null;
    const id = makeUserId(current.design.userRules);
    updateDesignPatch({
      userRules: [...current.design.userRules, createCustomChatterRule({ id })]
    });
    return id;
  }

  function removeUserRule(id: string) {
    const current = draftRef.current;
    updateDesignPatch({
      userRules: current.design.userRules.filter((rule) => rule.id !== id)
    });
  }

  function resetAllUserRules() {
    updateDesignPatch({ userRules: [] });
  }

  function estimateTrackPreviewMs(track: ElementTrackConfig): number {
    const rate = Math.max(0.1, Math.min(4, track.playbackRate || 1));
    const isVector = track.animation === 'vector-placement';
    const rawDuration = isVector
      ? track.vector.durationMs || track.durationMs
      : track.durationMs;
    const speed = isVector ? Math.max(0.1, track.vector.speed || 1) : 1;
    const delay = isVector ? track.vector.delayMs : track.delayMs;
    const iterations =
      track.iterationCount === 'infinite'
        ? 1
        : Math.max(1, Math.min(4, Number(track.iterationCount) || 1));
    const total = delay + (rawDuration / rate / speed) * iterations;
    return Math.max(350, Math.min(6000, Math.ceil(total + 180)));
  }

  /**
   * Play a preset on the live preview without committing it to the draft. A
   * preview click therefore never overwrites the user's saved timing/playback
   * fields, and any edit or replay cancels it early.
   */
  function previewTrack(
    element: AnimationElementKey,
    trackKey: AnimationTrackKey,
    track: ElementTrackConfig
  ) {
    cancelPendingTrackPreview(false);
    const current = draftRef.current;
    const baseElements = current.design.anim.elements ?? createDefaultElementAnimations();
    const previewSpec: ElementTrackConfig = {
      ...track,
      enabled: true,
      playState: 'running'
    };
    const previewOverlay: OverlaySettings = {
      ...current,
      design: {
        ...current.design,
        anim: {
          ...current.design.anim,
          elements: {
            ...baseElements,
            [element]: { ...baseElements[element], [trackKey]: previewSpec }
          } as ElementAnimationsConfig
        }
      }
    };
    const waitMs = estimateTrackPreviewMs(previewSpec);
    pushLivePreview(previewOverlay);
    iframeRef.current?.contentWindow?.postMessage(
      { type: trackKey === 'exit' ? 'chummy_trigger_exit' : 'chummy_replay_in' },
      window.location.origin
    );
    previewTimerRef.current = window.setTimeout(() => {
      previewTimerRef.current = null;
      pushLivePreview(draftRef.current);
    }, waitMs);
  }

  function replayInAnimations() {
    cancelPendingTrackPreview(true);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'chummy_replay_in' },
      window.location.origin
    );
  }

  function triggerExitAnimations() {
    cancelPendingTrackPreview(true);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'chummy_trigger_exit' },
      window.location.origin
    );
  }

  function applyTheme(themeId: OverlayThemeId) {
    const theme = OVERLAY_THEMES.find((t) => t.id === themeId);
    if (!theme) return;
    const current = draftRef.current;
    const nextDesign: OverlayDesignConfig = {
      ...DEFAULT_OVERLAY_DESIGN,
      ...structuredClone(theme.patch),
      highlight: current.design.highlight,
      roles: current.design.roles,
      userRules: current.design.userRules,
      filters: current.design.filters,
      vectors: current.design.vectors
    };
    commitOverlayChange({
      ...current,
      design: nextDesign
    });
  }

  function resetDesign() {
    commitOverlayChange({
      ...draftRef.current,
      design: structuredClone(DEFAULT_OVERLAY_DESIGN),
      customCss: ''
    });
  }

  function exportPreset() {
    const current = draftRef.current;
    const file = buildOverlayPresetFile({
      name: `Chummy overlay ${new Date().toISOString().slice(0, 10)}`,
      design: current.design,
      customCss: current.customCss
    });
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'chummy-overlay-preset.json';
    link.click();
    URL.revokeObjectURL(url);
    setStatusNotice('Preset exported');
    setTimeout(() => setStatusNotice(null), 2000);
  }

  async function importPreset(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const preset = parseOverlayPresetFile(await file.text());
      commitOverlayChange({
        ...draftRef.current,
        design: preset.design,
        customCss: preset.customCss
      });
      setActiveVectorId(preset.design.vector?.id ?? '');
      setStatusNotice(`Imported ${preset.name}`);
      setTimeout(() => setStatusNotice(null), 2400);
    } catch (err) {
      setStatusNotice(err instanceof Error ? `Import failed: ${err.message}` : 'Import failed.');
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatusNotice(`${label} copied`);
      setTimeout(() => setStatusNotice(null), 2000);
    } catch {
      setStatusNotice('Copy failed; select and copy manually.');
    }
  }

  return (
    <div className="overlay-studio">
      <div className="overlay-config-pane">
        <div className="studio-designer-bar">
          <div className="designer-subtabs" role="tablist" aria-label="Overlay designer sections">
            <button
              type="button"
              role="tab"
              className="subtab-btn"
              aria-selected={designerTab === 'themes'}
              onClick={() => setDesignerTab('themes')}
            >
              Themes &amp; Filters
            </button>
            <button
              type="button"
              role="tab"
              className="subtab-btn"
              aria-selected={designerTab === 'bubble'}
              onClick={() => setDesignerTab('bubble')}
            >
              Bubble Designer
            </button>
            <button
              type="button"
              role="tab"
              className="subtab-btn"
              aria-selected={designerTab === 'animations'}
              onClick={() => setDesignerTab('animations')}
            >
              In &amp; Out Animations
            </button>
            <button
              type="button"
              role="tab"
              className="subtab-btn"
              aria-selected={designerTab === 'roles'}
              onClick={() => setDesignerTab('roles')}
            >
              Who&apos;s Chatting
            </button>
            <button
              type="button"
              role="tab"
              className="subtab-btn"
              aria-selected={designerTab === 'vector'}
              onClick={() => setDesignerTab('vector')}
            >
              Vector Placement
            </button>
            <button
              type="button"
              role="tab"
              className="subtab-btn"
              aria-selected={designerTab === 'typography'}
              onClick={() => setDesignerTab('typography')}
            >
              Type &amp; Badges
            </button>
            <button
              type="button"
              role="tab"
              className="subtab-btn"
              aria-selected={designerTab === 'css'}
              onClick={() => setDesignerTab('css')}
            >
              CSS Output
            </button>
          </div>

          <div className="designer-save-bar">
            <label className="inline-check">
              <input
                type="checkbox"
                checked={autoApply}
                onChange={(e) => setAutoApply(e.target.checked)}
              />
              <span>Auto-apply</span>
            </label>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void saveNow(draftOverlay)}
              disabled={saving}
            >
              {saving ? 'Applying...' : 'Apply to /overlay'}
            </button>
            <button type="button" className="btn" onClick={exportPreset}>
              Export preset
            </button>
            <label className="btn" style={{ cursor: 'pointer' }}>
              Import preset
              <input
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={(e) => void importPreset(e)}
              />
            </label>
            {statusNotice && (
              <span style={{ fontSize: '12px', color: 'var(--live-text)' }}>{statusNotice}</span>
            )}
          </div>
        </div>

        {designerTab === 'themes' && (
          <ThemesAndFiltersPanel
            channels={channels}
            overlay={draftOverlay}
            urlMode={urlMode}
            channelScope={channelScope}
            fullObsUrl={fullObsUrl}
            onUrlModeChange={setUrlMode}
            onChannelScopeChange={setChannelScope}
            onCopyUrl={() => void copyText(fullObsUrl, 'OBS URL')}
            onApplyTheme={applyTheme}
            onUpdateOverlay={updateOverlayPatch}
            onUpdateDesign={updateDesignPatch}
          />
        )}

        {designerTab === 'bubble' && (
          <BubbleDesignerPanel
            bubble={draftOverlay.design.bubble}
            onChange={updateBubblePatch}
          />
        )}

        {designerTab === 'animations' && (
          <AnimationDesignerPanel
            overlay={draftOverlay}
            onUpdateOverlay={updateOverlayPatch}
            onUpdateAnim={updateAnimPatch}
            onUpdateHighlight={updateHighlightPatch}
            onUpdateDesign={updateDesignPatch}
            onReplayIn={replayInAnimations}
            onTriggerExit={triggerExitAnimations}
            onPreviewTrack={previewTrack}
          />
        )}

        {designerTab === 'roles' && (
          <RoleDesignerPanel
            roles={draftOverlay.design.roles}
            userRules={draftOverlay.design.userRules}
            onUpdateRole={updateRoleRule}
            onResetAllRoles={resetAllRoles}
            onUpdateUserRule={updateUserRule}
            onAddUserRule={addUserRule}
            onRemoveUserRule={removeUserRule}
            onResetAllUserRules={resetAllUserRules}
          />
        )}

        {designerTab === 'vector' && (
          <VectorDesignerPanel
            vectors={vectorList}
            activeId={activeVectorId}
            onChange={updateVectorPatch}
            onAdd={addVector}
            onRemove={removeVector}
            onMove={moveVector}
            onSelect={setActiveVectorId}
          />
        )}

        {designerTab === 'typography' && (
          <TypographyAndEventsPanel
            overlay={draftOverlay}
            onUpdateOverlay={updateOverlayPatch}
            onUpdateDesign={updateDesignPatch}
            onUpdateTypography={updateTypographyPatch}
            onUpdateBadges={updateBadgesPatch}
          />
        )}

        {designerTab === 'css' && (
          <CssExportPanel
            compiledCss={compiledCss}
            extraCss={draftOverlay.customCss}
            fullCss={fullCss}
            onExtraCssChange={(css) => updateOverlayPatch({ customCss: css })}
            onCopyFullCss={() => void copyText(fullCss, 'Full OBS CSS')}
            onResetDesign={resetDesign}
          />
        )}
      </div>

      <div className="overlay-preview-pane">
        <div className="preview-toolbar">
          <div className="toggle-group">
            <span className="setting-desc">Backdrop:</span>
            <button
              type="button"
              className={`switch-btn ${previewBg === 'checker' ? 'is-selected-btn' : ''}`}
              aria-pressed={previewBg === 'checker'}
              onClick={() => setPreviewBg('checker')}
            >
              Transparent
            </button>
            <button
              type="button"
              className={`switch-btn ${previewBg === 'dark' ? 'is-selected-btn' : ''}`}
              aria-pressed={previewBg === 'dark'}
              onClick={() => setPreviewBg('dark')}
            >
              Dark
            </button>
            <button
              type="button"
              className={`switch-btn ${previewBg === 'scene' ? 'is-selected-btn' : ''}`}
              aria-pressed={previewBg === 'scene'}
              onClick={() => setPreviewBg('scene')}
            >
              Scene
            </button>
            <button
              type="button"
              className={`switch-btn ${previewBg === 'chroma' ? 'is-selected-btn' : ''}`}
              aria-pressed={previewBg === 'chroma'}
              onClick={() => setPreviewBg('chroma')}
            >
              Green
            </button>
          </div>
          <div className="toggle-group">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void onSendSampleBurst()}
            >
              Sample Burst
            </button>
            <button
              type="button"
              className="btn"
              onClick={replayInAnimations}
            >
              Replay In
            </button>
            <button
              type="button"
              className="btn"
              onClick={triggerExitAnimations}
            >
              Test Out
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void onSendTestMessage('youtube', 'superchat')}
            >
              YT Test
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => void onSendTestMessage('twitch', 'chat')}
            >
              TW Test
            </button>
          </div>
        </div>
        <div className={`preview-stage bg-${previewBg}`}>
          <iframe
            ref={iframeRef}
            title="Live OBS Overlay Preview"
            className="preview-iframe"
            src={previewIframePath}
            onLoad={() => pushLivePreview(draftOverlay)}
          />
        </div>
      </div>
    </div>
  );
};

export const ObsOverlayStudio = React.memo(ObsOverlayStudioInner);
