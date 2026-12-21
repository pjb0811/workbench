---
'@jbpark/workbench': minor
---

`@jbpark/workbench/code-editor` now requires `@jbpark/ui-kit` 11 (peer range `^11.0.0`, was `^10.4.0`). ui-kit 11.0.0 removes default exports, and the renderer now imports `CodeEditor` by name from `@jbpark/ui-kit/CodeEditor`. If you use `codeEditorRenderer` or `createCodeEditorRenderer`, upgrade `@jbpark/ui-kit` to 11 with this release. The main `@jbpark/workbench` entry does not use ui-kit.
