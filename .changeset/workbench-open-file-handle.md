---
'@jbpark/workbench': minor
---

Add a `ref` to `Workbench` that receives a `WorkbenchHandle`. Its `openFile(node, { line })` opens a file the way a tree click does, including a file the tree has not loaded, so a search result or a file name palette can show it. The promise resolves once the file is shown and rejects when the read fails. `line` reaches the editor renderer as the new optional `reveal` field of `WorkbenchEditorProps`, and the `@jbpark/workbench/code-editor` renderer puts the cursor on that line and scrolls it into view. Renderers that ignore `reveal` keep working.
