import { useCallback, useEffect, useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Alert,
  Card,
  Col,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import curl from '$doublecoreCurl';
import { useCurrentProject } from '../../common/project';

type Stats = {
  total: number;
  byType: Record<string, number>;
  byTool: Record<string, number>;
};

type FeedbackRecord = {
  id: number;
  type: 'negative' | 'miss';
  question: string;
  answer: string;
  userName?: string;
  createdAt: string;
};

function formatTime(value?: string) {
  if (!value) {
    return '';
  }
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) {
    return '';
  }
  return time.toLocaleString();
}

export default function Ops() {
  const { current, loaded, error: projectError } = useCurrentProject();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  const [feedbackTypes, setFeedbackTypes] = useState<Array<'miss' | 'negative'>>(['miss']);
  const [keyword, setKeyword] = useState('');
  const [records, setRecords] = useState<FeedbackRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState('');

  useEffect(() => {
    if (!current) {
      setStats(null);
      return;
    }
    curl({
      method: 'get',
      url: '/api/feedback/stats',
      query: { projectId: current.id },
    }).then((res) => {
      if (!res?.success) {
        setError(res?.message || '看板加载失败');
        setStats(null);
        return;
      }
      setError('');
      setStats(res.data as Stats);
    });
  }, [current]);

  const fetchRecords = useCallback((question: string) => {
    if (!current) {
      setRecords([]);
      return Promise.resolve();
    }
    setRecordsLoading(true);
    return curl({
      method: 'get',
      url: '/api/feedback/records',
      query: {
        projectId: current.id,
        type: feedbackTypes.join(','),
        question,
      },
    }).then((res) => {
      setRecordsLoading(false);
      if (!res?.success) {
        setRecordsError(res?.message || '反馈记录加载失败');
        setRecords([]);
        return;
      }
      setRecordsError('');
      setRecords(res.data?.records || []);
    });
  }, [current, feedbackTypes]);

  useEffect(() => {
    setKeyword('');
    fetchRecords('');
  }, [fetchRecords]);

  const typeOption = useMemo(() => {
    const entries = Object.entries(stats?.byType || {});
    return {
      tooltip: { trigger: 'item' },
      series: [
        {
          type: 'pie',
          radius: '65%',
          data: entries.map(([name, value]) => ({ name, value })),
        },
      ],
    };
  }, [stats]);

  const toolOption = useMemo(() => {
    const entries = Object.entries(stats?.byTool || {});
    return {
      xAxis: { type: 'category', data: entries.map(([k]) => k) },
      yAxis: { type: 'value' },
      series: [{ type: 'bar', data: entries.map(([, v]) => v) }],
    };
  }, [stats]);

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
    <div>
      <Typography.Title level={4}>{current.name} 的问答运营看板</Typography.Title>
      {error ? <Alert type="error" message={error} style={{ marginBottom: 16 }} /> : null}
      <Typography.Paragraph type="secondary">
        正向、反向、未命中都会记下当时的问题和最终回答。
      </Typography.Paragraph>
      <Row gutter={16}>
        <Col span={12}>
          <Card title="反馈类型分布">
            <ReactECharts option={typeOption} style={{ height: 280 }} />
          </Card>
        </Col>
        <Col span={12}>
          <Card title="按工具标签">
            <ReactECharts option={toolOption} style={{ height: 280 }} />
          </Card>
        </Col>
      </Row>
      <Card title="未命中 / 负反馈" style={{ marginTop: 16 }}>
        <Space style={{ marginBottom: 16 }} wrap>
          <Select
            mode="multiple"
            value={feedbackTypes}
            style={{ minWidth: 180 }}
            options={[
              { value: 'miss', label: '未命中' },
              { value: 'negative', label: '负反馈' },
            ]}
            onChange={(value: Array<'miss' | 'negative'>) => {
              setFeedbackTypes(value.length ? value : ['miss', 'negative']);
            }}
          />
          <Input.Search
            allowClear
            placeholder="按对话问题查询"
            style={{ width: 280 }}
            value={keyword}
            onChange={(event) => {
              const value = event.target.value;
              setKeyword(value);
              if (!value) {
                fetchRecords('');
              }
            }}
            onSearch={(value) => fetchRecords(value)}
          />
        </Space>
        {recordsError ? <Alert type="error" message={recordsError} style={{ marginBottom: 16 }} /> : null}
        <Table
          rowKey="id"
          loading={recordsLoading}
          dataSource={records}
          locale={{ emptyText: recordsError ? '加载失败' : '没有符合条件的反馈' }}
          columns={[
            {
              title: '对话问题',
              dataIndex: 'question',
              render: (question: string) => (
                <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                  {question}
                </Typography.Paragraph>
              ),
            },
            {
              title: '最终回答',
              dataIndex: 'answer',
              render: (answer: string) => (
                <Typography.Paragraph
                  style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}
                  ellipsis={{ rows: 3, expandable: true, symbol: '展开' }}
                >
                  {answer}
                </Typography.Paragraph>
              ),
            },
            {
              title: '反馈用户',
              dataIndex: 'userName',
              width: 140,
              render: (userName: string) => userName || '',
            },
            {
              title: '反馈类型',
              dataIndex: 'type',
              width: 110,
              render: (type: FeedbackRecord['type']) => (
                type === 'miss'
                  ? <Tag>未命中</Tag>
                  : <Tag color="red">负反馈</Tag>
              ),
            },
            {
              title: '时间',
              dataIndex: 'createdAt',
              width: 180,
              render: (createdAt: string) => formatTime(createdAt),
            },
          ]}
        />
      </Card>
    </div>
  );
}