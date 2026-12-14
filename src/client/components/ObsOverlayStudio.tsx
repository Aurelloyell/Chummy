import React, { useEffect, useMemo, useRef, useState } from 'react';
import { compileOverlayDesignCss } from '../../shared/overlayCssCompiler';
import { DEFAULT_OVERLAY_DESIGN, DEFAULT_ROLE_STYLES, OVERLAY_THEMES } from '../../shared/overlayPresets';
import {
  AnimationDesignConfig,
  AppSettings,
  BubbleDesignConfig,
  ChannelConfig,
  ChatMessage,
  ChatterRoleKey,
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

type DesignerTab = 'themes' | 'bubble' | 'animations' | 'roles' | 'vector' | 'typography' | 'css';

interface ObsOverlayStudioProps {
  channels: ChannelConfig[];
  settings: AppSettings;
  onSaveOverlaySettings: (patch: Partial<OverlaySettings>) => Promise<void>;
  onSendTestMessage: (platform: Platform, eventType: ChatMessage['eventType']) => Promise<void>;
  onSendSampleBurst: () => Promise<void>;
}

export const ObsOverlayStudio: React.FC<ObsOverlayStudioProps> = ({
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

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const debounceRef = useRef<number | null>(null);
  const draftRef = useRef<OverlaySettings>(settings.overlay);
  const dirtyRef = useRef(false);
  const editVersionRef = useRef(0);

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
    },
    []
  );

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

  function pushLivePreview(nextOverlay: OverlaySettings) {
    const nextCompiled = compileOverlayDesignCss(nextOverlay.design);
    const nextExtra = nextOverlay.customCss?.trim()
      ? `\n\n/* Extra Custom CSS */\n${nextOverlay.customCss.trim()}`
      : '';
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: 'chummy_preview_update',
        overlay: nextOverlay,
        compiledCss: `${nextCompiled}${nextExtra}`
      },
      window.location.origin
    );
  }

  function commitOverlayChange(nextOverlay: OverlaySettings) {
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

  function updateVectorPatch(patch: Partial<VectorLayerConfig>) {
    updateDesignPatch({
      vector: { ...draftRef.current.design.vector, ...patch }
    });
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

  function replayInAnimations() {
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'chummy_replay_in' },
      window.location.origin
    );
  }

  function triggerExitAnimations() {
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
      filters: current.design.filters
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
          />
        )}

        {designerTab === 'roles' && (
          <RoleDesignerPanel
            roles={draftOverlay.design.roles}
            onUpdateRole={updateRoleRule}
            onResetAllRoles={resetAllRoles}
          />
        )}

        {designerTab === 'vector' && (
          <VectorDesignerPanel
            vector={draftOverlay.design.vector}
            onChange={updateVectorPatch}
          />
        )}

        {designerTab === 'typography' && (
          <TypographyAndEventsPanel
            overlay={draftOverlay}
            onUpdateOverlay={updateOverlayPatch}
            onUpdateDesign={updateDesignPatch}
            onUpdateTypography={updateTypographyPatch}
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
