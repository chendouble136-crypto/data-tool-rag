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
import { getSessionUser } from '../../common/session';

type UserRow = {
  id: number;
  username: string;
  nickname: string;
  role: string;
};

const ROLE_LABEL: Record<string, string> = {
  admin: '管理员',
  user: '普通用户',
};

export default function Users() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [open, setOpen] = useState(false);
  const selfId = getSessionUser()?.id;

  const fetchUsers = useCallback(() => {
    setLoading(true);
    return curl({ method: 'get', url: '/api/users' }).then((res) => {
      setLoading(false);
      if (!res?.success) {
        setError(res?.message || '用户列表加载失败');
        return;
      }
      setError('');
      setUsers(res.data?.users || []);
    });
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({ role: 'user' });
    setOpen(true);
  };

  const openEdit = (row: UserRow) => {
    setEditing(row);
    form.setFieldsValue({
      username: row.username,
      nickname: row.nickname,
      role: row.role,
      password: '',
    });
    setOpen(true);
  };

  const submit = async () => {
    const values = await form.validateFields();
    const res = await curl({
      method: editing ? 'put' : 'post',
      url: editing ? `/api/users/${editing.id}` : '/api/users',
      data: values,
    });
    if (res?.success) {
      setOpen(false);
      fetchUsers();
    }
  };

  return (
    <Space direction="vertical" style={{ width: '100%' }} size="large">
      <div>
        <Typography.Title level={4}>用户管理</Typography.Title>
        <Typography.Text type="secondary">
          管理员维护账号。负责人身份在项目管理里绑定。
        </Typography.Text>
      </div>
      {error ? <Alert type="error" message={error} /> : null}
      <Button type="primary" onClick={openCreate}>新建用户</Button>
      <Table
        rowKey="id"
        loading={loading}
        dataSource={users}
        locale={{ emptyText: error ? '加载失败' : '还没有用户' }}
        columns={[
          { title: '账号', dataIndex: 'username' },
          { title: '昵称', dataIndex: 'nickname' },
          {
            title: '角色',
            dataIndex: 'role',
            render: (role: string) => ROLE_LABEL[role] || role,
          },
          {
            title: '操作',
            render: (_, row: UserRow) => (
              <Space>
                <Button type="link" onClick={() => openEdit(row)}>编辑</Button>
                <Popconfirm
                  title="删除这个用户？"
                  onConfirm={() => curl({
                    method: 'delete',
                    url: `/api/users/${row.id}`,
                  }).then((res) => {
                    if (res?.success) {
                      fetchUsers();
                    }
                  })}
                >
                  <Button type="link" danger disabled={row.id === selfId}>删除</Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Modal
        title={editing ? '编辑用户' : '新建用户'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={submit}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="username" label="账号" rules={[{ required: !editing, message: '请填写账号' }]}>
            <Input disabled={Boolean(editing)} />
          </Form.Item>
          <Form.Item name="nickname" label="昵称" rules={[{ required: true, message: '请填写昵称' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="角色" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'admin', label: '管理员' },
                { value: 'user', label: '普通用户' },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="password"
            label="密码"
            rules={editing ? [] : [{ required: true, message: '请填写密码' }]}
          >
            <Input.Password placeholder={editing ? '留空则不修改' : ''} />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
