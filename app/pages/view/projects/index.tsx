import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Typography,
} from 'antd';
import curl from '$doublecoreCurl';
import type { ProjectItem } from '../../store/project';

type UserOption = {
  id: number;
  username: string;
  nickname: string;
};

export default function Projects() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [editing, setEditing] = useState<ProjectItem | null>(null);
  const [open, setOpen] = useState(false);

  const fetchProjects = useCallback(() => {
    setLoading(true);
    return curl({ method: 'get', url: '/api/projects' }).then((res) => {
      setLoading(false);
      if (!res?.success) {
        setError(res?.message || '项目列表加载失败');
        return;
      }
      setError('');
      setProjects(res.data?.projects || []);
      window.dispatchEvent(new Event('dtr:projects'));
    });
  }, []);

  useEffect(() => {
    fetchProjects();
    curl({ method: 'get', url: '/api/users' }).then((res) => {
      if (res?.success) {
        setUsers(res.data?.users || []);
      }
    });
  }, [fetchProjects]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setOpen(true);
  };

  const openEdit = (row: ProjectItem) => {
    setEditing(row);
    form.setFieldsValue({
      name: row.name,
      code: row.code,
      description: row.description,
      driveFolderId: row.driveFolderId,
      ownerIds: (row.owners || []).map((item) => item.id),
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const res = await curl({
      method: editing ? 'put' : 'post',
      url: editing ? `/api/projects/${editing.id}` : '/api/projects',
      data: values,
    });
    if (res?.success) {
      setOpen(false);
      fetchProjects();
    }
  };

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="large">
      <div>
        <Typography.Title level={4}>项目管理</Typography.Title>
        <Typography.Text type="secondary">
          一个工具一个项目，可以绑定多名负责人。负责人进入平台后只能看到自己的项目。
        </Typography.Text>
      </div>
      {error ? <Alert type="error" message={error} /> : null}
      <Button type="primary" onClick={openCreate}>新建项目</Button>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={projects}
        locale={{ emptyText: error ? '加载失败' : '还没有项目' }}
        columns={[
          { title: '名称', dataIndex: 'name' },
          { title: '编码', dataIndex: 'code' },
          {
            title: '负责人',
            dataIndex: 'owners',
            render: (owners: ProjectItem['owners']) => (
              owners?.map((item) => item.nickname || item.username).join('、') || '未绑定'
            ),
          },
          { title: 'Drive 文件夹', dataIndex: 'driveFolderId' },
          {
            title: '操作',
            render: (_, row: ProjectItem) => (
              <Space>
                <Button type="link" onClick={() => openEdit(row)}>编辑</Button>
                <Popconfirm
                  title="删除项目会同时去掉评测题和该项目的向量"
                  onConfirm={() => curl({
                    method: 'delete',
                    url: `/api/projects/${row.id}`,
                  }).then((res) => {
                    if (res?.success) {
                      fetchProjects();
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
        title={editing ? '编辑项目' : '新建项目'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请填写名称' }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="code"
            label="编码"
            rules={[{ required: !editing, message: '请填写编码' }]}
            extra="小写字母开头，用于隔离这个项目的知识库"
          >
            <Input disabled={Boolean(editing)} placeholder="timestone" />
          </Form.Item>
          <Form.Item name="description" label="说明">
            <Input />
          </Form.Item>
          <Form.Item name="driveFolderId" label="Google Drive 文件夹 ID">
            <Input placeholder="灌库前从这个文件夹拉文档" />
          </Form.Item>
          <Form.Item name="ownerIds" label="负责人">
            <Select
              mode="multiple"
              optionFilterProp="label"
              options={users.map((item) => ({
                value: item.id,
                label: item.nickname || item.username,
              }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
