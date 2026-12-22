---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-22-compaction-instructions

English | [中文](2026-12-22-compaction-instructions.zh.md)

## Summary

The compaction/start event records optional additionalInstructions for the summarizer.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

```yaml persistence-change
schemaVersion: 1
id: 2026-12-22-compaction-instructions
baseline: false
changes:
  - root: "event:compaction/start"
    previous: "2026-09-11-initial"
    after: "3c40f3730546108e0718888277f780edd5108f3eed4fefdc76fd2750b5dd6fdf"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

Writers omit blank guidance. Readers accept earlier records without this field. Older readers can ignore the added string because the lock, selected history and checkpoint replacement have the same meaning. The string stays outside the conversation.

<a id="verification"></a>
## Verification

All 202 compaction-basic tests passed. The manual-compact SDK scenario captured the extra text in the summary request and verified its absence from the initial and continuation requests.

<a id="dev-note"></a>
## Dev Note

None.
