import { useEffect, useState } from 'react';
import { Button, Card, Form, Input, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import curl from '$doublecoreCurl';
import { setSessionUser } from '../../common/session';
import appIcon from '../../assets/app-icon.jpg';
import './index.less';

export default function Login() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then((response) => response.json())
      .then((res) => {
        if (res?.success && res.data) {
          setSessionUser(res.data);
          navigate('/workbench', { replace: true });
        }
      })
      .catch(() => {});
  }, [navigate]);

  const onFinish = async (values: { username: string; password: string }) => {
    setSubmitting(true);
    const res = await curl({
      method: 'post',
      url: '/api/auth/login',
      data: {
        username: values.username,
        password: values.password,
      },
    });
    setSubmitting(false);
    if (!res?.success || !res.data) {
      return;
    }
    setSessionUser(res.data);
    navigate('/workbench', { replace: true });
  };

  return (
    <div className="login-page">
      <Card className="login-card" variant="borderless">
        <div className="login-brand">
          <img className="login-mark" src={appIcon} alt="" />
          <Typography.Title level={3} style={{ marginTop: 0, marginBottom: 4 }}>
            Data Tool RAG
          </Typography.Title>
          <Typography.Paragraph type="secondary">使用账号登录</Typography.Paragraph>
        </div>
        <Form layout="vertical" onFinish={onFinish} autoComplete="off">
          <Form.Item
            label="账号"
            name="username"
            rules={[{ required: true, message: '请输入账号' }]}
          >
            <Input placeholder="账号" />
          </Form.Item>
          <Form.Item
            label="密码"
            name="password"
            rules={[{ required: true, message: '请输入密码' }]}
          >
            <Input.Password placeholder="密码" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            登录
          </Button>
        </Form>
        <Typography.Paragraph type="secondary" className="login-hint">
          管理员 admin / admin123
          <br />
          普通用户 user / user123
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
