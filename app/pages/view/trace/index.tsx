import { useEffect, useState } from 'react';
import { Button, Descriptions, Tag, Timeline, Typography } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import curl from '$doublecoreCurl';
import { useCurrentProject } from '../../common/project';
import MarkdownView from '../../widgets/markdown-view';
import './index.less';

type TraceStep = {
  type?: string;
  iteration?: number;
  name?: string;
  args?: unknown;
  result?: unknown;
  observation?: unknown;
  output?: unknown;
  reason?: unknown;
  error?: unknown;
  action?: { name?: string; args?: unknown };
  childRunId?: string;
};

type TraceRun = {
  runId?: string;
  input?: string;
  output?: string;
  agentName?: string;
  threadId?: string;
  createdAt?: number;
  steps?: TraceStep[];
};

const TYPE_META: Record<string, { label: string; color: string }> = {
  plan: { label: '规划', color: 'blue' },
  skill: { label: '技能', color: 'purple' },
  tool: { label: '工具', color: 'geekblue' },
  observe: { label: '观察', color: 'cyan' },
  final: { label: '回答', color: 'green' },
  guardrail: { label: '拦截', color: 'red' },
  delegation: { label: '委派', color: 'gold' },
};

function formatTime(value?: number) {
  const time = Number(value);
  if (!Number.isFinite(time) || time <= 0) {
    return '';
  }
  return new Date(time).toLocaleString();
}

function formatValue(value: unknown) {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function stepDetail(step: TraceStep) {
  const blocks: Array<{ label: string; value: string }> = [];
  const args = step.action?.args ?? step.args;
  if (args !== undefined) {
    blocks.push({ label: '参数', value: formatValue(args) });
  }
  if (step.result !== undefined) {
    blocks.push({ label: '结果', value: formatValue(step.result) });
  }
  if (step.observation) {
    blocks.push({ label: '观察', value: formatValue(step.observation) });
  }
  if (step.output) {
    blocks.push({ label: '输出', value: formatValue(step.output) });
  }
  if (step.reason) {
    blocks.push({ label: '原因', value: formatValue(step.reason) });
  }
  if (step.error) {
    blocks.push({ label: '错误', value: formatValue(step.error) });
  }
  return blocks;
}

export default function TraceDetail() {
  const { runId } = useParams();
  const navigate = useNavigate();
  const { current } = useCurrentProject();
  const [loading, setLoading] = useState(true);
  const [run, setRun] = useState<TraceRun | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setRun(null);
    if (!current) {
      setLoading(false);
      setError('还没有可管理的项目');
      return () => {
        cancelled = true;
      };
    }
    curl({
      method: 'get',
      url: `/api/traces/${runId}`,
      query: { projectId: current.id },
    }).then((res: { success?: boolean; message?: string; data?: TraceRun }) => {
      if (cancelled) {
        return;
      }
      setLoading(false);
      if (!res?.success) {
        setError(res?.message || '轨迹加载失败');
        return;
      }
      setRun(res.data || null);
    });
    return () => {
      cancelled = true;
    };
  }, [runId, current]);

  const steps = run?.steps || [];

  return (
    <div className="trace-page">
      <Button type="link" style={{ paddingLeft: 0 }} onClick={() => navigate('/trace')}>
        返回列表
      </Button>
      <Typography.Title level={4}>Trace 详情</Typography.Title>
      <Typography.Paragraph type="secondary">运行 {runId}</Typography.Paragraph>
      {loading ? <Typography.Text type="secondary">加载中…</Typography.Text> : null}
      {!loading && error ? (
        <Typography.Text type="danger">{error}</Typography.Text>
      ) : null}
      {!loading && !error && !run ? (
        <Typography.Text type="secondary">没有这条轨迹</Typography.Text>
      ) : null}
      {!loading && !error && run ? (
        <>
          <Descriptions column={1} size="small" style={{ marginBottom: 16 }}>
            <Descriptions.Item label="问题">{run.input || ''}</Descriptions.Item>
            <Descriptions.Item label="回答">
              <MarkdownView text={run.output || ''} />
            </Descriptions.Item>
            <Descriptions.Item label="Agent">{run.agentName || ''}</Descriptions.Item>
            <Descriptions.Item label="会话">
              {run.threadId ? (
                <Button
                  type="link"
                  style={{ padding: 0, height: 'auto' }}
                  onClick={() => navigate(`/workbench/${run.threadId}`)}
                >
                  {run.threadId}
                </Button>
              ) : (
                ''
              )}
            </Descriptions.Item>
            <Descriptions.Item label="时间">{formatTime(run.createdAt)}</Descriptions.Item>
          </Descriptions>
          {steps.length === 0 ? (
            <Typography.Text type="secondary">这次回答没有记录步骤</Typography.Text>
          ) : (
            <Timeline
              items={steps.map((step, index) => {
                const meta = TYPE_META[step.type || ''] || {
                  label: step.type || '步骤',
                  color: 'default',
                };
                const name = step.name || step.action?.name;
                return {
                  color: step.error || step.type === 'guardrail' ? 'red' : 'blue',
                  children: (
                    <div className="run-step">
                      <div className="run-step-title">
                        <Tag color={meta.color}>{meta.label}</Tag>
                        {name ? <Typography.Text strong>{name}</Typography.Text> : null}
                        {Number.isFinite(step.iteration) ? (
                          <Typography.Text type="secondary">
                            第 {(step.iteration || 0) + 1} 轮
                          </Typography.Text>
                        ) : null}
                      </div>
                      {stepDetail(step).map((item) => (
                        <div key={`${index}-${item.label}`} className="run-step-block">
                          <Typography.Text type="secondary">{item.label}</Typography.Text>
                          {item.label === '输出' ? (
                            <MarkdownView text={item.value} />
                          ) : (
                            <pre>{item.value}</pre>
                          )}
                        </div>
                      ))}
                    </div>
                  ),
                };
              })}
            />
          )}
        </>
      ) : null}
    </div>
  );
}
