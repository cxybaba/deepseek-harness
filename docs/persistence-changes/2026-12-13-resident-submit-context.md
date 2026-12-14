---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-13-resident-submit-context

English | [中文](2026-12-13-resident-submit-context.zh.md)

## Summary

Records the latest admitted resident user context independently of the compactable message surface. Newly admitted Claude Code submit contexts may declare their placement in the message source.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

```yaml persistence-change
schemaVersion: 1
id: 2026-12-13-resident-submit-context
baseline: false
changes:
  - root: "event:agent/inbox/spliced"
    previous: "2026-11-24-todo-reminder-source"
    after: "94cc120b854e55b806e063c1ecc3ac2a541ad0369a533c330f044f4ca08fde3e"
    decision: same-version
  - root: "event:developer/message"
    previous: "2026-11-24-todo-reminder-source"
    after: "dbed0366ab2548d499dae25ad935a8b6ccfa5930d18808235123ae62a17f1174"
    decision: same-version
  - root: "event:request/resident-context"
    previous: null
    after: "782edad5dbc47789daddb09ca3c54011c30cc4012860b780013348a1d1fcd26e"
    decision: same-version
  - root: "event:session/title-llm-request"
    previous: "2026-11-24-todo-reminder-source"
    after: "4339e15e4d3f8c0083328dd867ce75b658c12b717cf04e0616ed998ebcc73f34"
    decision: same-version
  - root: "event:user/message"
    previous: "2026-11-24-todo-reminder-source"
    after: "58a670e68dd9defe20055a92d0b6056c37c951e162ad2472a0e4c193bc487ce5"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

A new reader treats the absence of resident events as an empty slot. Untagged historical hooks retain their original meaning. An old reader can ignore the optional placement field on an append; if it encounters the required request/resident-context event it refuses to load the log instead of replaying the wrong prompt. No existing event is rewritten.

<a id="verification"></a>
## Verification

Focused Session replay, hook bridge and compaction tests exercised A/A/B admissions, a restored prefix, replacement outside a summary, and isolated child state. The Web tests covered tagged and untagged records.

<a id="dev-note"></a>
## Dev Note

None.
