# @jbpark/workbench

## 0.5.0

### Minor Changes

- baa5b84: Add a `ref` to `Workbench` that receives a `WorkbenchHandle`. Its `openFile(node, { line })` opens a file the way a tree click does, including a file the tree has not loaded, so a search result or a file name palette can show it. The promise resolves once the file is shown and rejects when the read fails. `line` reaches the editor renderer as the new optional `reveal` field of `WorkbenchEditorProps`, and the `@jbpark/workbench/code-editor` renderer puts the cursor on that line and scrolls it into view. Renderers that ignore `reveal` keep working.

## 0.4.0

### Minor Changes

- 69494b9: `@jbpark/workbench/code-editor` now requires `@jbpark/ui-kit` 11 (peer range `^11.0.0`, was `^10.4.0`). ui-kit 11.0.0 removes default exports, and the renderer now imports `CodeEditor` by name from `@jbpark/ui-kit/CodeEditor`. If you use `codeEditorRenderer` or `createCodeEditorRenderer`, upgrade `@jbpark/ui-kit` to 11 with this release. The main `@jbpark/workbench` entry does not use ui-kit.

## 0.3.0

### Minor Changes

- 4469e1f: Add sidebar size props and `renderLayout` to `Workbench`. `defaultSidebarSize`, `minSidebarSize` and `maxSidebarSize` set the sidebar width and its limits in percent (20, 15 and 50 by default), and `onSidebarResize` reports the width when a drag or key press that changed it ends, e.g. to persist it. `renderLayout({ sidebar, main, sidebarId })` arranges the tree and editor regions instead of the built-in side-by-side layout, for example stacked on a narrow screen. The sidebar separator now comes from `useSplitResize` in `@jbpark/use-hooks`.

## 0.2.0

### Minor Changes

- 057c96e: Add `onBeforeCloseTab` to `Workbench`, so a consumer can confirm or cancel closing a tab with unsaved edits. Without it, closing still discards the edits as before.

## 0.1.0

### Minor Changes

- 1bd7bb2: First release of `@jbpark/workbench`: a headless React file tree and editor widget backed by a swappable `WorkbenchAdapter`. It ships `Workbench` (lazy, virtualized tree; drag-sortable tabs; resizable sidebar; read-only mode; dark and light themes), `FileTree`, `FileEditor` with an engine-neutral editor renderer contract, `createFsAdapter`, `createHttpAdapter`, and a ui-kit CodeEditor renderer in `@jbpark/workbench/code-editor`.
