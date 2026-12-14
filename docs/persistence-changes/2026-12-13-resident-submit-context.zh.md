---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-13-resident-submit-context

[English](2026-12-13-resident-submit-context.md) | 中文

## 概述

在可压缩的消息历史之外记录最近获准的常驻用户上下文。新写入的 Claude Code 提交上下文可在消息来源中声明放置模式。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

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
## 兼容性

新读取器将没有常驻事件的日志视为没有常驻内容，未标注的旧钩子保留原义。旧读取器可忽略追加消息上的可选模式字段；遇到必读的 request/resident-context 事件时会拒绝加载，而不是重放错误的提示词。已有事件不会被改写。

<a id="verification"></a>
## 验证

会话回放、钩子桥接与压缩定向测试覆盖 A/A/B 提交、从持久记录恢复前缀、在摘要之外替换正文以及子会话状态隔离。Web 测试覆盖有标记和无标记的历史。

<a id="dev-note"></a>
## 开发备注

无。
