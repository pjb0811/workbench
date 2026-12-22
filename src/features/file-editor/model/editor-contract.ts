import type { ReactNode } from 'react';

/**
 * Engine-neutral language of an open file. Each editor integration maps it to
 * its own language setting, and maps a value it does not support to plain
 * text.
 */
export type WorkbenchEditorLanguage =
  | 'javascript'
  | 'jsx'
  | 'typescript'
  | 'tsx'
  | 'json'
  | 'css'
  | 'html'
  | 'markdown'
  | 'plaintext';

/** A position for the editor to move to. Lines are 1-based. */
export interface WorkbenchEditorReveal {
  line: number;
}

/** Color scheme of the widget and the editor inside it. */
export type WorkbenchColorTheme = 'dark' | 'light';

/**
 * Props every editor renderer receives. Engine-specific options stay in the
 * renderer's closure, so this contract carries no CodeMirror or Monaco types.
 */
export interface WorkbenchEditorProps {
  /** Name of the open file, used for display and language detection. */
  filename?: string;
  content: string;
  /** Detected from `filename` by the widget. */
  language: WorkbenchEditorLanguage;
  /** While true, the renderer must not call `onChange` or `onSave`. */
  readOnly: boolean;
  theme: WorkbenchColorTheme;
  onChange: (content: string) => void;
  /** Called with the latest text when the user asks to save. */
  onSave?: (content: string) => void;
  /**
   * A line to select and scroll into view. Each request is a new object, so
   * a renderer applies it when the object changes, and the same line can be
   * requested twice. A line past the end means the last line. Renderers that
   * ignore it still work.
   */
  reveal?: WorkbenchEditorReveal;
}

export type WorkbenchEditorRenderer = (
  props: WorkbenchEditorProps,
) => ReactNode;
