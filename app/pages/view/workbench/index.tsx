import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Input, Tag, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import curl from '$doublecoreCurl';
import { getSessionUser } from '../../common/session';
import { useCurrentProject } from '../../common/project';
import streamRequest from '../../common/stream';
import MarkdownView from '../../widgets/markdown-view';
import FeedbackBar from '../../widgets/feedback-bar';
import './index.less';

const THREAD_KEY = 'dataToolRag.threadId';
const MESSAGE_KEY = 'dataToolRag.messages';
const AGENT_NAME = 'data-tool-agent';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  pending?: boolean;
  runId?: string;
  threadId?: string;
  questionForFeedback?: string;
};

function readStorage(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null | undefined) {
  try {
    if (!value) {
      sessionStorage.removeItem(key);
      return;
    }
    sessionStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function loadMessages(): ChatMessage[] {
  const raw = readStorage(MESSAGE_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as ChatMessage[];
    return Array.isArray(parsed) ? parsed.filter((item) => !item.pending) : [];
  } catch {
    return [];
  }
}

function readRun(data: unknown) {
  if (!data || typeof data !== 'object') {
    return { output: '', runId: '', threadId: '' };
  }
  const record = data as Record<string, unknown>;
  if (typeof record.output === 'string') {
    return {
      output: record.output,
      runId: String(record.runId || ''),
      threadId: String(record.threadId || ''),
    };
  }
  return {
    output: '',
    runId: String(record.runId || ''),
    threadId: String(record.threadId || ''),
  };
}

function extractDocIds(text: string) {
  const ids = new Set<string>();
  const re = /docId[:\s]+([a-zA-Z0-9_-]+)/gi;
  let match = re.exec(text);
  while (match) {
    ids.add(match[1]);
    match = re.exec(text);
  }
  return Array.from(ids);
}

export default function Workbench() {
  const navigate = useNavigate();
  const { threadId: routeThreadId } = useParams();
  const threadRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);
  const composingRef = useRef(false);
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const { current, list } = useCurrentProject();
  const isAdmin = getSessionUser()?.role === 'admin';
  const showNewChat = isAdmin || list.length > 0;

  const fetchCheckpoint = async () => {
    if (!routeThreadId) {
      return;
    }
    setSending(true);
    try {
      const res = await curl({
        method: 'get',
        url: `/api/ai/checkpoint/${routeThreadId}`,
      });
      setMessages((res?.data?.messages as ChatMessage[]) || []);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (routeThreadId) {
      fetchCheckpoint();
      writeStorage(THREAD_KEY, routeThreadId);
    }
  }, [routeThreadId]);

  useEffect(() => {
    const onNewChat = () => {
      writeStorage(THREAD_KEY, null);
      writeStorage(MESSAGE_KEY, null);
      setMessages([]);
      setDraft('');
      navigate('/workbench');
    };
    window.addEventListener('dtr:new-chat', onNewChat);
    return () => window.removeEventListener('dtr:new-chat', onNewChat);
  }, [navigate]);

  useEffect(() => {
    if (!sending) {
      writeStorage(
        MESSAGE_KEY,
        JSON.stringify(messages.filter((item) => !item.pending)),
      );
    }
  }, [messages, sending]);

  useLayoutEffect(() => {
    const node = threadRef.current;
    if (node) {
      node.scrollTop = node.scrollHeight;
    }
  }, [messages]);

  const resetConversation = () => {
    writeStorage(THREAD_KEY, null);
    writeStorage(MESSAGE_KEY, null);
    setMessages([]);
    setDraft('');
    navigate('/workbench');
  };

  const send = async () => {
    const input = draft.trim();
    if (!input || sendingRef.current) {
      return;
    }
    sendingRef.current = true;
    const threadId = readStorage(THREAD_KEY);
    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: input,
    };
    const pendingId = `assistant-${Date.now()}`;
    setDraft('');
    setSending(true);
    setMessages((current) =>
      current.concat(userMessage, {
        id: pendingId,
        role: 'assistant',
        content: '',
        pending: true,
        questionForFeedback: input,
      }),
    );

    const res = await streamRequest({
      url: '/api/ai/agent/run/stream',
      data: {
        input,
        agentName: AGENT_NAME,
        ...(threadId ? { threadId } : {}),
        ...(current ? { projectId: current.id } : {}),
      },
      onEvent({ event, data }) {
        if (event === 'delta' && data && typeof data === 'object' && 'delta' in data) {
          const delta = String((data as { delta: string }).delta);
          setMessages((current) =>
            current.map((item) =>
              item.id === pendingId
                ? { ...item, content: `${item.content || ''}${delta}` }
                : item,
            ),
          );
        }
      },
    });

    sendingRef.current = false;
    setSending(false);

    const run = readRun(res?.data);
    if (run.threadId) {
      writeStorage(THREAD_KEY, run.threadId);
      window.dispatchEvent(new Event('dtr:threads'));
      if (current) {
        curl({
          method: 'post',
          url: '/api/sessions/bind',
          data: { threadId: run.threadId, projectId: current.id },
        });
      }
    }

    setMessages((current) =>
      current.map((item) => {
        if (item.id !== pendingId) {
          return item;
        }
        const content =
          run.output || item.content || (res as { message?: string })?.message || '未返回内容，可尝试转人工/oncall。';
        return {
          ...item,
          pending: false,
          content,
          runId: run.runId,
          threadId: run.threadId,
        };
      }),
    );
  };

  return (
    <div className="workbench-page">
      <div className="workbench-toolbar">
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            Data Tool RAG Agent
          </Typography.Title>
          <Typography.Text type="secondary">
            TimeStone 埋点 · Fullstack 录像回放 · eds-charts · SSE 流式 · 引用溯源
          </Typography.Text>
        </div>
        {showNewChat ? (
          <Button
            icon={<PlusOutlined />}
            onClick={resetConversation}
            disabled={sending}
            type="primary"
          >
            新对话
          </Button>
        ) : null}
      </div>
      <div className="workbench-thread" ref={threadRef}>
        {messages.length === 0 ? (
          <Typography.Paragraph className="workbench-empty" type="secondary">
            示例：eds-charts LineChart 的 yAxis 怎么配？ TimeStone page_view 必填字段？ sessionId 录像黑屏如何查日志？
          </Typography.Paragraph>
        ) : null}
        {messages.map((item) => {
          if (item.role === 'user') {
            return (
              <div className="workbench-row workbench-row-user" key={item.id}>
                <div className="workbench-bubble">{item.content}</div>
              </div>
            );
          }
          const docIds = extractDocIds(item.content);
          return (
            <div className="workbench-row" key={item.id}>
              <div className="workbench-bubble workbench-bubble-assistant">
                {item.pending && !item.content ? (
                  <Typography.Text type="secondary">流式生成中…</Typography.Text>
                ) : (
                  <>
                    {docIds.length ? (
                      <div className="workbench-sources">
                        {docIds.map((id) => (
                          <Tag key={id} color="blue">
                            docId: {id}
                          </Tag>
                        ))}
                      </div>
                    ) : null}
                    <MarkdownView text={item.content} />
                    {!item.pending && item.questionForFeedback ? (
                      <FeedbackBar
                        question={item.questionForFeedback}
                        answer={item.content}
                        threadId={item.threadId}
                        runId={item.runId}
                        projectId={current?.id}
                      />
                    ) : null}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="workbench-composer">
        <Input.TextArea
          value={draft}
          autoSize={{ minRows: 2, maxRows: 6 }}
          placeholder="自然语言提问（Enter 发送）"
          disabled={sending}
          onChange={(e) => setDraft(e.target.value)}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={() => {
            window.setTimeout(() => {
              composingRef.current = false;
            }, 0);
          }}
          onPressEnter={(e) => {
            if (e.shiftKey || composingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) {
              return;
            }
            e.preventDefault();
            send();
          }}
        />
        <Button type="primary" loading={sending} onClick={send}>
          发送
        </Button>
      </div>
    </div>
  );
}