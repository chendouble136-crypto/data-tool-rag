import React from 'react';
import { Navigate } from 'react-router-dom';
import Layouts from './layouts';

export default [
  {
    path: '/',
    element: <Navigate to="/login" replace />,
  },
  {
    path: '/login',
    component: () => React.lazy(() => import('./view/login')),
  },
  {
    component: Layouts,
    children: [
      {
        path: '/workbench',
        component: () => React.lazy(() => import('./view/workbench')),
      },
      {
        path: '/workbench/:threadId',
        component: () => React.lazy(() => import('./view/workbench')),
      },
      {
        path: '/knowledge',
        component: () => React.lazy(() => import('./view/knowledge')),
      },
      {
        path: '/sessions',
        component: () => React.lazy(() => import('./view/sessions')),
      },
      {
        path: '/ops',
        component: () => React.lazy(() => import('./view/ops')),
      },
      {
        path: '/eval',
        component: () => React.lazy(() => import('./view/eval')),
      },
      {
        path: '/users',
        component: () => React.lazy(() => import('./view/users')),
      },
      {
        path: '/projects',
        component: () => React.lazy(() => import('./view/projects')),
      },
      {
        path: '/trace',
        component: () => React.lazy(() => import('./view/traces')),
      },
      {
        path: '/trace/:runId',
        component: () => React.lazy(() => import('./view/trace')),
      },
    ],
  },
];
