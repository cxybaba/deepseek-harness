---
description: "记录持久化类型更改及其兼容性确认。"
kind: persistence-change
---

# 2026-12-11-model-http-observations

[English](2026-12-11-model-http-observations.md) | 中文

## 概述

request/http 记录每次模型请求的发送、接口标识、字符串请求体的字节数和 SHA-256，以及 HTTP 状态或传输失败。

## 目录

- [声明](#declaration)
- [兼容性](#compatibility)
- [验证](#verification)
- [开发备注](#dev-note)

<a id="declaration"></a>
## 声明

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
## 兼容性

旧日志无需补记录。新事件可忽略且不改变消息序列，旧读取器可以保留而不解释。缺少记录不能推断没有请求。

<a id="verification"></a>
## 验证

DeepSeek 回环测试对照会话指纹和接口收到的请求；JSONL 测试恢复没有响应的发送记录；传输测试覆盖非成功状态、重试与 fetch 失败，并验证不记录凭据或响应正文。

<a id="dev-note"></a>
## 开发备注

无。
