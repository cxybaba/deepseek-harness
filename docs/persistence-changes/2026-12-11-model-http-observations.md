---
description: "Records a persistence type transition and its compatibility acknowledgement."
kind: persistence-change
---

# 2026-12-11-model-http-observations

English | [中文](2026-12-11-model-http-observations.zh.md)

## Summary

Records each model fetch attempt, its endpoint label, string body size and SHA-256, and its HTTP status or transport failure in request/http.

## Table of Contents

- [Declaration](#declaration)
- [Compatibility](#compatibility)
- [Verification](#verification)
- [Dev Note](#dev-note)

<a id="declaration"></a>
## Declaration

```yaml persistence-change
schemaVersion: 1
id: 2026-12-11-model-http-observations
baseline: false
changes:
  - root: "event:request/http"
    previous: null
    after: "44207faaacc7c8fff68a982d55517e2aa5dc564b3a2e29abe8343c9e32661ec5"
    decision: same-version
```

<a id="compatibility"></a>
## Compatibility

Existing logs need no new records. Each observation is ignorable and has no surface operation: older readers may retain it without interpreting it. Absence does not indicate zero requests.

<a id="verification"></a>
## Verification

The DeepSeek loopback test compares session digests with received requests. The JSONL test restores a send without a reply. Transport tests cover non-success statuses, retries and rejected fetches without recording credentials or response text.

<a id="dev-note"></a>
## Dev Note

None.
