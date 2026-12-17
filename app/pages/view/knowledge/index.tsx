import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import curl from '$doublecoreCurl';
import { useCurrentProject } from '../../common/project';

type ChunkRow = {
  chunkIndex?: number;
  content?: string;
};

type DocumentRow = {
  docId: string;
  source?: string;
  chunkCount?: number;
  chunks?: ChunkRow[];
};

type EvalDetail = {
  id?: number;
  question?: string;
  recalled?: boolean;
  cited?: boolean;
  expectedDocIds?: string[];
  docIds?: string[];
  missingDocIds?: string[];
  missingTerms?: string[];
};

type EvalReport = {
  topK?: number;
  recallAtK?: number;
  citationAccuracy?: number;
  details?: EvalDetail[];
};

function percent(value?: number) {
  if (typeof value !== 'number') {
    return '';
  }
  return `${Math.round(value * 1000) / 10}%`;
}

function joinList(values?: string[]) {
  return values && values.length ? values.join(', ') : '无';
}

function resultTag(passed?: boolean) {
  return passed ? <Tag color="green">通过</Tag> : <Tag color="red">未通过</Tag>;
}

function evalResultView(report?: EvalReport) {
  if (!report?.details?.length) {
    return null;
  }
  return (
    <Space direction="vertical" style={{ width: '100%' }} size="middle">
      <Typography.Text>
        {`Recall@${report.topK} ${percent(report.recallAtK)}，引用准确率 ${percent(report.citationAccuracy)}`}
      </Typography.Text>
      <Table
        size="small"
        pagination={false}
        rowKey="id"
        dataSource={report.details}
        columns={[
          { title: '问题', dataIndex: 'question' },
          {
            title: '召回',
            dataIndex: 'recalled',
            width: 90,
            render: (passed: boolean) => resultTag(passed),
          },
          {
            title: '引用',
            dataIndex: 'cited',
            width: 90,
            render: (passed: boolean) => resultTag(passed),
          },
          {
            title: '期望 docId',
            dataIndex: 'expectedDocIds',
            render: (ids: string[]) => joinList(ids),
          },
          {
            title: '命中 docId',
            dataIndex: 'docIds',
            render: (ids: string[]) => joinList(ids),
          },
          {
            title: '缺少 docId',
            dataIndex: 'missingDocIds',
            render: (ids: string[]) => joinList(ids),
          },
          {
            title: '缺少的接口名',
            dataIndex: 'missingTerms',
            render: (terms: string[]) => joinList(terms),
          },
        ]}
      />
    </Space>
  );
}

function showSyncResult(title: string, message: string, report?: EvalReport) {
  Modal.info({
    title,
    width: 860,
    content: (
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
          {message}
        </Typography.Paragraph>
        {evalResultView(report)}
      </Space>
    ),
    okText: '知道了',
    maskClosable: false,
  });
}

export default function Knowledge() {
  const { current, loaded, error: projectError } = useCurrentProject();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [filters, setFilters] = useState({ docId: '', source: '' });

  const fetchList = useCallback(() => {
    if (!current) {
      setDocuments([]);
      return Promise.resolve();
    }
    setLoading(true);
    return curl({
      method: 'get',
      url: '/api/knowledge/documents',
      query: { projectId: current.id },
    }).then((res) => {
      setLoading(false);
      if (!res?.success) {
        setError(res?.message || '文档列表加载失败');
        setDocuments([]);
        return;
      }
      setError('');
      setDocuments(res.data?.documents || []);
    });
  }, [current]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const filtered = useMemo(
    () =>
      documents.filter((item) => {
        const docId = String(item.docId ?? '');
        const source = String(item.source ?? '');
        const q1 = filters.docId.trim().toLowerCase();
        const q2 = filters.source.trim().toLowerCase();
        return (
          (!q1 || docId.toLowerCase().includes(q1)) &&
          (!q2 || source.toLowerCase().includes(q2))
        );
      }),
    [documents, filters],
  );

  const syncFixtures = async () => {
    if (!current) {
      return;
    }
    setSyncing(true);
    let res: { success?: boolean; message?: string; data?: Record<string, any> } = {};
    try {
      const response = await fetch('/api/knowledge/sync', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: current.id }),
      });
      res = await response.json();
    } catch (error) {
      res = { success: false, message: '同步请求失败' };
    }
    setSyncing(false);
    if (res?.success) {
      if (res.data?.skipped) {
        showSyncResult('灌库结果', '文件内容未变化，已跳过灌库和评测');
        fetchList();
        return;
      }
      const count = res.data?.pulled?.files?.length;
      showSyncResult(
        '灌库结果',
        count == null ? '已同步至向量库' : `已从 Google Drive 拉取 ${count} 个文件并灌库`,
        res.data?.eval,
      );
      fetchList();
      return;
    }
    showSyncResult('灌库未通过', res?.message || '同步失败', res?.data?.eval);
  };

  const uploadFile = async (file: File) => {
    if (!current) {
      return;
    }
    const body = new FormData();
    body.append('file', file);
    body.append('projectId', String(current.id));
    setLoading(true);
    const res = await curl({
      method: 'post',
      url: '/api/knowledge/documents',
      data: body,
      timeout: 120000,
    });
    setLoading(false);
    if (res?.success) {
      message.success(
        res.data?.skipped
          ? '内容未变化，已跳过'
          : `写入 ${res.data?.chunks ?? 0} 个片段`,
      );
      fetchList();
    }
  };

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
    <Space direction="vertical" style={{ width: '100%' }} size="large">
      <div>
        <Typography.Title level={4}>{current.name} 的知识库</Typography.Title>
        <Typography.Text type="secondary">
          同步时先从该项目的 Google Drive 拉文档，灌库后用这个项目的评测题回归。分数下降会回滚，不发布这次结果。
        </Typography.Text>
      </div>
      {error ? <Alert type="error" message={error} /> : null}
      <Space wrap>
        <Button type="primary" loading={syncing} onClick={syncFixtures}>
          从 Google Drive 同步
        </Button>
        <Upload
          showUploadList={false}
          beforeUpload={(file) => {
            uploadFile(file);
            return false;
          }}
        >
          <Button loading={loading}>上传 Markdown / PDF</Button>
        </Upload>
      </Space>
      <Form layout="inline" form={form} onValuesChange={(_, values) => setFilters(values)}>
        <Form.Item name="docId" label="docId">
          <Input allowClear placeholder="过滤 docId" />
        </Form.Item>
        <Form.Item name="source" label="source">
          <Input allowClear placeholder="文件名" />
        </Form.Item>
      </Form>
      <Table
        rowKey="docId"
        loading={loading}
        dataSource={filtered}
        expandable={{
          expandRowByClick: true,
          expandedRowRender: (row: DocumentRow) => (
            <Table
              size="small"
              pagination={false}
              rowKey={(chunk) => String(chunk.chunkIndex)}
              dataSource={row.chunks || []}
              locale={{ emptyText: '没有分块' }}
              columns={[
                { title: '序号', dataIndex: 'chunkIndex', width: 80 },
                {
                  title: '内容',
                  dataIndex: 'content',
                  render: (content: string) => (
                    <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                      {content}
                    </Typography.Paragraph>
                  ),
                },
              ]}
            />
          ),
        }}
        columns={[
          { title: 'docId', dataIndex: 'docId' },
          { title: 'source', dataIndex: 'source' },
          { title: 'chunks', dataIndex: 'chunkCount' },
          {
            title: '操作',
            render: (_, row) => (
              <Popconfirm
                title="删除该文档向量？"
                onConfirm={() =>
                  curl({
                    method: 'delete',
                    url: `/api/knowledge/documents/${row.docId}`,
                    query: { projectId: current.id },
                  }).then((res) => {
                    if (res?.success) {
                      fetchList();
                    }
                  })
                }
              >
                <Button type="link" danger>
                  删除
                </Button>
              </Popconfirm>
            ),
          },
        ]}
      />
    </Space>
  );
}