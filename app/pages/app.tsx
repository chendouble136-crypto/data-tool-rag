import type { ReactNode } from 'react';
import { ConfigProvider } from 'antd';
import { appleTheme } from './theme';
import './apple.less';

type AppProps = {
  children?: ReactNode;
};

export default function App({ children }: AppProps) {
  return <ConfigProvider theme={appleTheme}>{children}</ConfigProvider>;
}