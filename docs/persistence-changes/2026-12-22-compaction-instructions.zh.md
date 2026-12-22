---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-22-compaction-instructions

[English](2026-12-22-compaction-instructions.md) | 中文

## 概述

compaction/start 事件通过可选字段 additionalInstructions 记录摘要模型的补充指令。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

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
## 兼容性

写入方省略空白指令。新读取方兼容缺少此字段的旧记录。锁、历史选区和检查点替换的含义不变，旧读取方可忽略新增字符串。该字段不进入对话历史。

<a id="verification"></a>
## 验证

compaction-basic 的 202 个测试全部通过。SDK 的 manual-compact 场景验证了摘要请求带有补充指令，首次请求和续聊请求均未携带该指令。

<a id="dev-note"></a>
## 开发备注

无。
