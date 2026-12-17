import { useEffect, useState } from 'react';
import { Alert, Button, Table, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import curl from '$doublecoreCurl';
import { useCurrentProject } from '../../common/project';

function formatTime(value: unknown) {
  const time = typeof value === 'number' ? value : Date.parse(String(value || ''));
  if (!time) {
    return '';
  }
  return new Date(time).toLocaleString();
}

export default function Sessions() {
  const navigate = useNavigate();
  const { current, loaded, error: projectError } = useCurrentProject();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [list, setList] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    if (!current) {
      setList([]);
      return;
    }
    setLoading(true);
    curl({
      method: 'get',
      url: '/api/sessions',
      query: { projectId: current.id },
    }).then((res) => {
      setLoading(false);
      if (!res?.success) {
        setError(res?.message || '会话加载失败');
        setList([]);
        return;
      }
      setError('');
      setList(res.data?.threads || []);
    });
  }, [current]);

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
      <Typography.Title level={4}>{current.name} 的历史会话</Typography.Title>
      {error ? <Alert type="error" message={error} style={{ marginBottom: 16 }} /> : null}
      <Table
        loading={loading}
        rowKey={(row) => String(row.threadId || row.id)}
        dataSource={list}
        locale={{ emptyText: error ? '加载失败' : '这个项目还没有会话' }}
        columns={[
          { title: '问题', dataIndex: 'name' },
          {
            title: '更新',
            dataIndex: 'updatedAt',
            render: (value: unknown) => formatTime(value),
          },
          {
            title: '操作',
            render: (_, row) => (
              <Button
                type="link"
                onClick={() =>
                  navigate(`/workbench/${row.threadId || row.id}`)
                }
              >
                继续对话
              </Button>
            ),
          },
        ]}
      />
    </div>
  );
}