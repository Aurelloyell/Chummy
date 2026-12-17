import { sanitizeOverlayDesign } from '../../../shared/overlaySanitize';
import { OverlayDesignConfig } from '../../../shared/types';

export interface OverlayPresetFile {
  kind: 'chummy-overlay-preset';
  version: 1;
  name: string;
  exportedAt: string;
  design: OverlayDesignConfig;
  customCss: string;
}

export function buildOverlayPresetFile(params: {
  name: string;
  design: OverlayDesignConfig;
  customCss: string;
}): OverlayPresetFile {
  return {
    kind: 'chummy-overlay-preset',
    version: 1,
    name: params.name.trim().slice(0, 80) || 'Chummy overlay preset',
    exportedAt: new Date().toISOString(),
    design: sanitizeOverlayDesign(params.design),
    customCss: params.customCss.slice(0, 20000)
  };
}

export function parseOverlayPresetFile(raw: string): OverlayPresetFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Preset file must contain a JSON object.');
  }
  const source = parsed as Record<string, unknown>;
  if (source.kind !== 'chummy-overlay-preset') {
    throw new Error('This JSON file is not a Chummy overlay preset.');
  }
  if (!source.design || typeof source.design !== 'object' || Array.isArray(source.design)) {
    throw new Error('Preset file is missing its design payload.');
  }
  return {
    kind: 'chummy-overlay-preset',
    version: 1,
    name:
      typeof source.name === 'string' && source.name.trim()
        ? source.name.trim().slice(0, 80)
        : 'Imported overlay preset',
    exportedAt:
      typeof source.exportedAt === 'string' ? source.exportedAt : new Date().toISOString(),
    design: sanitizeOverlayDesign(source.design as Partial<OverlayDesignConfig>),
    customCss:
      typeof source.customCss === 'string' ? source.customCss.slice(0, 20000) : ''
  };
}
