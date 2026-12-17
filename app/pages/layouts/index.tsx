import { useCallback, useEffect, useState } from 'react';
import { Button, Layout, Menu, Select, Typography, theme } from 'antd';
import {
  AppstoreOutlined,
  BarChartOutlined,
  BookOutlined,
  CommentOutlined,
  FormOutlined,
  HistoryOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  NodeIndexOutlined,
  PlusOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useDispatch } from 'react-redux';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import curl from '$doublecoreCurl';
import { setSessionUser, type SessionUser } from '../common/session';
import { useCurrentProject } from '../common/project';
import { setProjectState, type ProjectItem } from '../store/project';
import './index.less';

const { Header, Sider, Content } = Layout;
const PROJECT_KEY = 'dataToolRag.projectId';

type ThreadItem = {
  threadId?: string;
  id?: string;
  name?: string;
};

function menuKey(pathname: string) {
  if (pathname.startsWith('/knowledge')) return 'knowledge';
  if (pathname.startsWith('/sessions')) return 'sessions';
  if (pathname.startsWith('/ops')) return 'ops';
  if (pathname.startsWith('/trace')) return 'trace';
  if (pathname.startsWith('/eval')) return 'eval';
  if (pathname.startsWith('/users')) return 'users';
  if (pathname.startsWith('/projects')) return 'projects';
  return 'workbench';
}

function allows(pathname: string, paths: string[]) {
  return paths.some((item) => pathname === item || pathname.startsWith(`${item}/`));
}

export default function Layouts() {
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [threads, setThreads] = useState<ThreadItem[]>([]);
  const dispatch = useDispatch();
  const { list: projects, loaded: projectLoaded, currentId } = useCurrentProject();
  const navigate = useNavigate();
  const location = useLocation();
  const selectedKey = menuKey(location.pathname);
  const isAdmin = user?.role === 'admin';
  const isOwner = !isAdmin && projects.length > 0;

  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  const loadProjects = useCallback(() => {
    return curl({ method: 'get', url: '/api/projects' }).then((res: {
      success?: boolean;
      message?: string;
      data?: { projects?: ProjectItem[] };
    }) => {
      if (!res?.success) {
        dispatch(setProjectState({
          list: [],
          currentId: null,
          loaded: true,
          error: res?.message || '项目加载失败',
        }));
        return;
      }
      const list = res.data?.projects || [];
      const saved = Number(sessionStorage.getItem(PROJECT_KEY) || '');
      const currentId = list.some((item) => item.id === saved)
        ? saved
        : (list[0]?.id ?? null);
      if (currentId) {
        sessionStorage.setItem(PROJECT_KEY, String(currentId));
      } else {
        sessionStorage.removeItem(PROJECT_KEY);
      }
      dispatch(setProjectState({
        list,
        currentId,
        loaded: true,
        error: '',
      }));
    });
  }, [dispatch]);

  const loadThreads = useCallback(() => {
    return curl({ method: 'get', url: '/api/ai/checkpoint/list' }).then((res: {
      success?: boolean;
      data?: ThreadItem[] | { threads?: ThreadItem[]; list?: ThreadItem[] };
    }) => {
      if (!res?.success) {
        return;
      }
      const raw = res.data;
      const list = Array.isArray(raw)
        ? raw
        : raw?.threads || raw?.list || [];
      setThreads(list);
    });
  }, []);

  useEffect(() => {
    curl({ method: 'get', url: '/api/auth/me' }).then((res: {
      success?: boolean;
      data?: SessionUser;
    }) => {
      if (!res?.success || !res.data) {
        navigate('/login', { replace: true });
        return;
      }
      setSessionUser(res.data);
      setUser(res.data);
    });
  }, [navigate]);

  useEffect(() => {
    if (!user) {
      return undefined;
    }
    loadProjects();
    const onProjects = () => loadProjects();
    window.addEventListener('dtr:projects', onProjects);
    return () => window.removeEventListener('dtr:projects', onProjects);
  }, [user, loadProjects]);

  useEffect(() => {
    if (!user || !projectLoaded) {
      return;
    }
    if (isAdmin) {
      return;
    }
    const paths = isOwner
      ? ['/workbench', '/knowledge', '/sessions', '/ops', '/eval', '/trace']
      : ['/workbench'];
    if (!allows(location.pathname, paths)) {
      navigate('/workbench', { replace: true });
    }
  }, [user, projectLoaded, isAdmin, isOwner, location.pathname, navigate]);

  useEffect(() => {
    if (!user || isAdmin || isOwner) {
      return undefined;
    }
    loadThreads();
    const onThreads = () => loadThreads();
    window.addEventListener('dtr:threads', onThreads);
    return () => window.removeEventListener('dtr:threads', onThreads);
  }, [user, isAdmin, isOwner, loadThreads]);

  const startNewChat = () => {
    window.dispatchEvent(new Event('dtr:new-chat'));
  };

  const changeProject = (projectId: number) => {
    sessionStorage.setItem(PROJECT_KEY, String(projectId));
    dispatch(setProjectState({ currentId: projectId }));
    sessionStorage.removeItem('dataToolRag.threadId');
    sessionStorage.removeItem('dataToolRag.messages');
    window.dispatchEvent(new Event('dtr:new-chat'));
  };

  const logout = () => {
    curl({ method: 'post', url: '/api/auth/logout' }).then(() => {
      setSessionUser(null);
      sessionStorage.clear();
      navigate('/login', { replace: true });
    });
  };

  if (!user || !projectLoaded) {
    return <div className="dtr-boot" />;
  }

  const contentItems = [
    { key: 'workbench', icon: <CommentOutlined />, label: 'Agent 工作台' },
    { key: 'knowledge', icon: <BookOutlined />, label: '知识库' },
    { key: 'eval', icon: <FormOutlined />, label: '评测集' },
    { key: 'sessions', icon: <HistoryOutlined />, label: '历史会话' },
    { key: 'ops', icon: <BarChartOutlined />, label: '运营看板' },
    { key: 'trace', icon: <NodeIndexOutlined />, label: 'Trace' },
  ];
  const adminItems = [
    ...contentItems,
    { key: 'users', icon: <TeamOutlined />, label: '用户管理' },
    { key: 'projects', icon: <AppstoreOutlined />, label: '项目管理' },
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider trigger={null} collapsible collapsed={collapsed} width={220}>
        <div className="dtr-logo">{!collapsed ? 'Data Tool RAG' : 'DTR'}</div>
        {isAdmin || isOwner ? (
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[selectedKey]}
            onClick={({ key }: { key: string }) => navigate(`/${key}`)}
            items={isAdmin ? adminItems : contentItems}
          />
        ) : (
          <div className="dtr-sider-user">
            <Button
              block
              type="primary"
              icon={<PlusOutlined />}
              onClick={startNewChat}
            >
              {collapsed ? '' : '新对话'}
            </Button>
            {!collapsed ? (
              <div className="dtr-session-list">
                <div className="dtr-session-title">最近会话</div>
                {threads.length === 0 ? (
                  <div className="dtr-session-empty">暂无会话</div>
                ) : (
                  threads.map((item) => {
                    const threadId = String(item.threadId || item.id || '');
                    if (!threadId) {
                      return null;
                    }
                    const active = location.pathname === `/workbench/${threadId}`;
                    return (
                      <button
                        type="button"
                        key={threadId}
                        className={
                          active
                            ? 'dtr-session-item dtr-session-item-active'
                            : 'dtr-session-item'
                        }
                        onClick={() => navigate(`/workbench/${threadId}`)}
                      >
                        {item.name || threadId}
                      </button>
                    );
                  })
                )}
              </div>
            ) : null}
          </div>
        )}
      </Sider>
      <Layout>
        <Header
          style={{
            padding: '0 16px',
            background: colorBgContainer,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div className="dtr-header-main">
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
            />
            {projects.length ? (
              <Select
                value={currentId ?? undefined}
                style={{ width: 220 }}
                options={projects.map((item) => ({ value: item.id, label: item.name }))}
                onChange={changeProject}
              />
            ) : null}
          </div>
          <div className="dtr-header-side">
            <Typography.Text type="secondary">
              {user.nickname || user.username}
            </Typography.Text>
            <Button type="link" onClick={logout}>
              退出
            </Button>
          </div>
        </Header>
        <Content
          style={{
            margin: '16px',
            padding: 16,
            minHeight: 280,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
          }}
        >
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
