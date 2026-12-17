import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Form, Input, Popconfirm, Space, Table, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import curl from '$doublecoreCurl';
import { useCurrentProject } from '../../common/project';

type TraceRow = {
  runId: string;
  input?: string;
  agentName?: string;
  threadId?: string;
  createdAt?: number;
  stepCount?: number;
};

function includesText(source: unknown, keyword: string) {
  const text = keyword.trim().toLowerCase();
  if (!text) {
    return true;
  }
  return String(source ?? '')
    .toLowerCase()
    .includes(text);
}

function formatTime(value?: number) {
  const time = Number(value);
  if (!Number.isFinite(time) || time <= 0) {
    return '';
  }
  return new Date(time).toLocaleString();
}

export default function Traces() {
  const navigate = useNavigate();
  const { current, loaded, error: projectError } = useCurrentProject();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [list, setList] = useState<TraceRow[]>([]);
  const [filters, setFilters] = useState({ runId: '', input: '' });

  const fetchList = useCallback(() => {
    if (!current) {
      setList([]);
      return Promise.resolve();
    }
    setLoading(true);
    setFailed(false);
    return curl({
      method: 'get',
      url: '/api/traces',
      query: { projectId: current.id },
    }).then((res: { success?: boolean; data?: { traces?: TraceRow[] } }) => {
      setLoading(false);
      if (!res?.success) {
        setFailed(true);
        setList([]);
        return;
      }
      setList(res.data?.traces || []);
    });
  }, [current]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const rows = useMemo(
    () =>
      list.filter(
        (item) =>
          includesText(item.runId, filters.runId) &&
          includesText(item.input, filters.input),
      ),
    [list, filters],
  );

  if (!loaded) {
    return <Typography.Text type="secondary">加载中…</Typography.Text>;
  }
  if (projectError) {
    return <Alert type="error" message={projectError} />;
  }
  if (!current) {
    return <Typography.Text type="secondary">还没有可管理的项目</Typography.Text>;
  }

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <div>
        <Typography.Title level={4} style={{ marginBottom: 4 }}>
          {current.name} 的 Trace
        </Typography.Title>
        <Typography.Text type="secondary">
          查看并删除这个项目的 Agent 运行轨迹
        </Typography.Text>
      </div>
      <Form
        form={form}
        layout="inline"
        onFinish={(values: { runId?: string; input?: string }) =>
          setFilters({
            runId: values.runId || '',
            input: values.input || '',
          })
        }
      >
        <Form.Item name="runId" label="runId">
          <Input allowClear placeholder="runId" />
        </Form.Item>
        <Form.Item name="input" label="问题">
          <Input allowClear placeholder="问题" />
        </Form.Item>
        <Form.Item>
          <Space>
            <Button type="primary" htmlType="submit">
              查询
            </Button>
            <Button
              onClick={() => {
                form.resetFields();
                setFilters({ runId: '', input: '' });
              }}
            >
              重置
            </Button>
          </Space>
        </Form.Item>
      </Form>
      {failed ? (
        <Typography.Text type="danger">
          列表加载失败
          <Button type="link" onClick={fetchList}>
            重试
          </Button>
        </Typography.Text>
      ) : null}
      <Table
        rowKey="runId"
        loading={loading}
        dataSource={rows}
        pagination={{
          showSizeChanger: true,
          showTotal: (count: number) => `共 ${count} 条`,
        }}
        locale={{ emptyText: loading ? '加载中' : '这个项目还没有轨迹' }}
        columns={[
          {
            title: '时间',
            dataIndex: 'createdAt',
            width: 180,
            render: (value: number) => formatTime(value),
          },
          {
            title: '问题',
            dataIndex: 'input',
            ellipsis: true,
          },
          {
            title: 'Agent',
            dataIndex: 'agentName',
            width: 160,
          },
          {
            title: '步骤',
            dataIndex: 'stepCount',
            width: 80,
          },
          {
            title: '操作',
            width: 160,
            render: (_: unknown, record: TraceRow) => (
              <Space>
                <Button
                  type="link"
                  style={{ paddingLeft: 0 }}
                  onClick={() => navigate(`/trace/${record.runId}`)}
                >
                  详情
                </Button>
                <Popconfirm
                  title="删除这条轨迹？"
                  onConfirm={() => curl({
                    method: 'delete',
                    url: `/api/traces/${record.runId}`,
                    query: { projectId: current.id },
                  }).then((res: { success?: boolean }) => {
                    if (res?.success) {
                      fetchList();
                    }
                  })}
                >
                  <Button type="link" danger>删除</Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
    </Space>
  );
}
