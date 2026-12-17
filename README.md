# Data Tool RAG

基于 [DoubleCore智能体框架](https://github.com/chendouble136-crypto/doubleCore) 做的工具类知识库问答Agent。支持多项目接入，一个项目一份文档、一份评测题和一份向量空间。业务同学用自然语言问接入和排障，回答要带上文档 `docId`。

工具范围：支持多项目接入，只要是问答类知识库都可以无缝接入，后期只需完善自己领域的知识库文件以及评测题，省去当客服的时间。

<img width="1502" height="754" alt="image" src="https://github.com/user-attachments/assets/97b4ecbc-e23b-481f-8cb1-efa0f07e3811" />


<img width="1395" height="778" alt="image" src="https://github.com/user-attachments/assets/e3425c79-4202-462f-82cc-6cdbbaef283a" />


<img width="1470" height="674" alt="image" src="https://github.com/user-attachments/assets/c90d5987-d6fa-4d87-a761-dca89f2edbbc" />


<img width="1211" height="790" alt="image" src="https://github.com/user-attachments/assets/af985142-6286-4cc7-be57-a42c7e24c7c5" />


<img width="1241" height="856" alt="image" src="https://github.com/user-attachments/assets/be1ef983-6b0e-47d4-98d9-a7c9d50b4eee" />


<img width="1096" height="838" alt="image" src="https://github.com/user-attachments/assets/b0d37107-0e39-44fc-b17b-25fa74fb96ba" />




## 架构

浏览器只谈业务仓的 Koa。登录、项目、灌库、评测、反馈、Trace、会话都在 MySQL。文档向量在 Qdrant，按项目代号隔离。对话由框架里的 Agent 运行，业务侧换成自己的检索和工具。

```mermaid
flowchart LR
  browser["浏览器"]
  koa["Koa 业务服务"]
  mysql["MySQL"]
  qdrant["Qdrant"]
  drive["Google Drive"]
  llm["对话模型"]
  embed["向量与重排"]

  browser -->|"页面与 /api"| koa
  koa --> mysql
  koa -->|"灌库、检索"| qdrant
  koa -->|"同步前拉取文档"| drive
  koa -->|"流式回答"| llm
  koa -->|"写入与排序"| embed
```

页面入口是 `app/pages/index.js`，经 `$doublecoreBoot` 挂上路由和项目状态。普通接口走 `$doublecoreCurl`。对话单独读 `text/event-stream`，不放进 `curl`。

```mermaid
flowchart TB
  subgraph pages ["页面"]
    login["登录"]
    workbench["工作台"]
    knowledge["知识库"]
    eval["评测集"]
    ops["运营看板"]
    trace["Trace"]
    admin["用户 / 项目"]
  end

  subgraph api ["业务接口"]
    auth["/api/auth"]
    projects["/api/projects"]
    knowledgeApi["/api/knowledge"]
    cases["/api/projects/:id/cases"]
    feedback["/api/feedback"]
    traces["/api/traces"]
    sessions["/api/sessions"]
  end

  subgraph agent ["Agent"]
    run["/api/ai/agent/run/stream"]
    tools["retrieve / 埋点元数据 / 组件 schema / 录像日志"]
  end

  login --> auth
  workbench --> run
  run --> tools
  knowledge --> knowledgeApi
  eval --> cases
  ops --> feedback
  trace --> traces
  admin --> projects
  workbench --> sessions
```

管理员能看到全部项目，以及用户和项目管理。项目负责人只能看到自己负责的项目。没有项目的普通用户只保留新对话和最近会话。

## 灌库

每个项目配置一个 Google Drive 文件夹。同步时先拉文件，再按文件名是否包含当前项目名过滤，忽略大小写。通过的文档写入 Qdrant，`department` 等于项目代号。

同一项目同时只有一道已发布的评测题。灌库之后只用这一道做回归：期望的 `docId` 都要出现在检索结果里，必须出现的接口名都要出现在对应文档的片段里。任一项不到 1，这次结果不发布，文档和向量回到同步前。文件内容和库里已有内容的哈希一致时，跳过写入，也不再评测。

```mermaid
flowchart TD
  start["从 Google Drive 同步"] --> pull["拉下文件夹"]
  pull --> filter["留下文件名包含项目名的文档"]
  filter --> empty{"还有文档吗"}
  empty -->|没有| rollback["回滚，不发布"]
  empty -->|有| hash{"全文哈希已存在"}
  hash -->|全部未变| skip["跳过灌库和评测"]
  hash -->|有新内容| write["写入 Qdrant"]
  write --> gate["用当前已发布的评测题回归"]
  gate --> pass{"召回和引用都是 1"}
  pass -->|是| save["记下分数，保留这次文档"]
  pass -->|否| rollback
```

知识库列表可以展开每篇文档的分块。灌库结束会弹出结果，列出这道题的召回、引用、命中的 `docId` 和缺掉的接口名，窗口不会自动关闭。

## 问答

工作台把问题和当前项目发给 `data-tool-agent`。检索只查这个项目的向量。回答流式返回，并标出用到的 `docId`。输入法还在选字时按回车，只确认候选词，不发送。

会话正文在 `checkpoint` 表。一轮运行的步骤在 `trace_run` 表，项目负责人可以查看和删除本项目的 Trace。

```mermaid
flowchart TD
  ask["用户提问"] --> stream["流式运行 Agent"]
  stream --> retrieve["检索当前项目的文档"]
  stream --> extra["按需查埋点、组件或录像日志"]
  retrieve --> answer["带回 docId 的回答"]
  extra --> answer
  answer --> saveTurn["写入 checkpoint"]
  answer --> saveTrace["写入 trace_run"]
  answer --> feedback{"用户反馈"}
  feedback --> positive["有帮助"]
  feedback --> negative["不准确"]
  feedback --> miss["未命中"]
  positive --> row["记下问题、回答和反馈人"]
  negative --> row
  miss --> row
```

运营看板按当前项目统计反馈。未命中和负反馈可以按问题模糊查询，也能两种一起看，默认先看未命中。

## 数据

| 表 | 放什么 |
| --- | --- |
| `user` | 账号、昵称、角色 |
| `project` | 项目名、代号、Drive 文件夹、最近一次通过的分数 |
| `project_owner` | 项目和负责人 |
| `eval_case` | 评测题；`published_at` 有值的才是生效题 |
| `feedback` | 正向、反向、未命中，以及当时的问题和回答 |
| `trace_run` | 一次 Agent 运行的输入、输出和步骤 |
| `checkpoint` | 会话消息 |
| `thread_project` | 会话属于哪个项目 |

## 本地运行

框架在同级目录 `../doubleCore`。Qdrant 需要单独启动。密钥放在 `.env`，不要提交。

```bash
cd ../doubleCore && npm run build
docker run -p 6333:6333 qdrant/qdrant
cd ../data-tool-rag
cp .env.example .env
npm install
npm start
npm run build:dev
```

后端是 `http://localhost:3012`，页面是 `http://localhost:9003`。

`.env` 里需要：

| 变量 | 用途 |
| --- | --- |
| `XAI_API_KEY` / `XAI_API_URL` | 对话模型 |
| `QWEN_API_KEY` | 向量和重排 |
| `QWEN_EMBEDDING_URL` / `QWEN_RERANK_URL` | 向量和重排地址 |
| `MYSQL_PASSWORD` | 本机 MySQL，库名 `data_tool_rag` |
| `GOOGLE_DRIVE_API_KEY` | 拉取项目文档 |
| `JWT_SECRET` | 登录票据 |

演示账号写在登录页：管理员 `admin` / `admin123`，普通用户 `user` / `user123`。

## 目录

```
app/ai/agents|prompts|tools     Agent 与工具
app/controllers|routers         登录、项目、知识库、评测、反馈、Trace
app/services                    灌库、评测、反馈、表结构
app/pages                       页面，入口是 index.js
data/fixtures/<项目代号>        同步后留给当前项目的文档
data/schemas|data/mock          组件 schema 和演示用的元数据、日志
```
