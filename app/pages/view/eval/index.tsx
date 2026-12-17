import { useCallback, useEffect, useState } from 'react';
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
} from 'antd';
import curl from '$doublecoreCurl';
import { useCurrentProject } from '../../common/project';

type EvalCase = {
  id: number;
  question: string;
  docIds: string[];
  terms: string[];
  publishedAt?: string | null;
};

function formatTime(value?: string | null) {
  if (!value) {
    return '';
  }
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) {
    return '';
  }
  return time.toLocaleString();
}

function splitList(value: string) {
  return String(value || '').split(/[,，]/).map((item) => item.trim()).filter(Boolean);
}

export default function EvalCases() {
  const { current, loaded, error: projectError } = useCurrentProject();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cases, setCases] = useState<EvalCase[]>([]);
  const [editing, setEditing] = useState<EvalCase | null>(null);
  const [open, setOpen] = useState(false);

  const fetchCases = useCallback(() => {
    if (!current) {
      return Promise.resolve();
    }
    setLoading(true);
    return curl({
      method: 'get',
      url: `/api/projects/${current.id}/cases`,
    }).then((res) => {
      setLoading(false);
      if (!res?.success) {
        setError(res?.message || '评测题加载失败');
        setCases([]);
        return;
      }
      setError('');
      setCases(res.data?.cases || []);
    });
  }, [current]);

  useEffect(() => {
    fetchCases();
  }, [fetchCases]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setOpen(true);
  };

  const openEdit = (row: EvalCase) => {
    setEditing(row);
    form.setFieldsValue({
      question: row.question,
      docIds: row.docIds.join(', '),
      terms: row.terms.join(', '),
    });
    setOpen(true);
  };

  const submit = async () => {
    if (!current) {
      return;
    }
    const values = await form.validateFields();
    const res = await curl({
      method: editing ? 'put' : 'post',
      url: editing
        ? `/api/projects/${current.id}/cases/${editing.id}`
        : `/api/projects/${current.id}/cases`,
      data: {
        question: values.question,
        docIds: splitList(values.docIds),
        terms: splitList(values.terms),
      },
    });
    if (res?.success) {
      setOpen(false);
      fetchCases();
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
        <Typography.Title level={4}>{current.name} 的评测集</Typography.Title>
        <Typography.Text type="secondary">
          同一时间只有一道已发布的题生效，灌库回归只用这一道。文档或接口变了，要一起改这道题。
        </Typography.Text>
      </div>
      {error ? <Alert type="error" message={error} /> : null}
      <Button type="primary" onClick={openCreate}>新建评测题</Button>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={cases}
        locale={{ emptyText: error ? '加载失败' : '还没有评测题' }}
        columns={[
          { title: '问题', dataIndex: 'question' },
          {
            title: '期望 docId',
            dataIndex: 'docIds',
            render: (docIds: string[]) => docIds.join(', '),
          },
          {
            title: '接口名',
            dataIndex: 'terms',
            render: (terms: string[]) => terms.join(', '),
          },
          {
            title: '状态',
            dataIndex: 'publishedAt',
            width: 100,
            render: (publishedAt: string | null) => (
              publishedAt
                ? <Tag color="green">已发布</Tag>
                : <Tag>未发布</Tag>
            ),
          },
          {
            title: '发布时间',
            dataIndex: 'publishedAt',
            width: 180,
            render: (publishedAt: string | null) => formatTime(publishedAt),
          },
          {
            title: '操作',
            render: (_, row: EvalCase) => (
              <Space>
                {row.publishedAt ? null : (
                  <Popconfirm
                    title="发布这道评测题？当前生效的题会改回未发布，之后灌库只回归这一道。"
                    onConfirm={() => curl({
                      method: 'post',
                      url: `/api/projects/${current.id}/cases/${row.id}/publish`,
                    }).then((res) => {
                      if (res?.success) {
                        fetchCases();
                      }
                    })}
                  >
                    <Button type="link">发布</Button>
                  </Popconfirm>
                )}
                <Button type="link" onClick={() => openEdit(row)}>编辑</Button>
                <Popconfirm
                  title="删除这道评测题？"
                  onConfirm={() => curl({
                    method: 'delete',
                    url: `/api/projects/${current.id}/cases/${row.id}`,
                  }).then((res) => {
                    if (res?.success) {
                      fetchCases();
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
      <Modal
        title={editing ? '编辑评测题' : '新建评测题'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="question" label="问题" rules={[{ required: true, message: '请填写问题' }]}>
            <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} />
          </Form.Item>
          <Form.Item
            name="docIds"
            label="期望 docId"
            rules={[{ required: true, message: '请填写 docId' }]}
            extra="多个用逗号分隔"
          >
            <Input placeholder="eds-charts-line-v3" />
          </Form.Item>
          <Form.Item
            name="terms"
            label="必须出现的接口名"
            rules={[{ required: true, message: '请填写接口名' }]}
            extra="多个用逗号分隔"
          >
            <Input placeholder="yField, yAxis" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
