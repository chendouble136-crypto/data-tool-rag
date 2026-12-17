import { Button, message } from 'antd';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import rehypeRaw from 'rehype-raw';
import './index.less';

const BLOCKED_TAGS = new Set([
  'script',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
  'base',
  'form',
]);

type HastNode = {
  type?: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

function rehypeSanitize() {
  return (tree: HastNode) => {
    const visit = (node: HastNode) => {
      if (!node || !Array.isArray(node.children)) {
        return;
      }
      node.children = node.children.filter(
        (child) => !(child.type === 'element' && child.tagName && BLOCKED_TAGS.has(child.tagName)),
      );
      node.children.forEach((child) => {
        if (child.type !== 'element') {
          return;
        }
        const properties = child.properties || {};
        Object.keys(properties).forEach((key) => {
          const raw = properties[key];
          const value = Array.isArray(raw) ? raw.join(' ') : String(raw ?? '');
          if (/^on/i.test(key) || /^\s*javascript:/i.test(value)) {
            delete properties[key];
          }
        });
        if (child.tagName === 'svg') {
          const width = Number(properties.width);
          const height = Number(properties.height);
          if (width > 0 && height > 0) {
            const ratio = `aspect-ratio:${width} / ${height}`;
            properties.style = properties.style
              ? `${properties.style};${ratio}`
              : ratio;
          }
        }
        child.properties = properties;
        visit(child);
      });
    };
    visit(tree);
  };
}

function sanitizeHtml(source: string) {
  const doc = new DOMParser().parseFromString(source, 'text/html');
  const visit = (node: Element) => {
    [...node.children].forEach((child) => {
      const tag = child.tagName.toLowerCase();
      if (BLOCKED_TAGS.has(tag)) {
        child.remove();
        return;
      }
      [...child.attributes].forEach((attr) => {
        if (/^on/i.test(attr.name) || /^\s*javascript:/i.test(attr.value)) {
          child.removeAttribute(attr.name);
        }
      });
      visit(child);
    });
  };
  visit(doc.body);
  doc.body.querySelectorAll('svg').forEach((svg) => {
    const width = Number(svg.getAttribute('width'));
    const height = Number(svg.getAttribute('height'));
    if (width > 0 && height > 0) {
      svg.style.aspectRatio = `${width} / ${height}`;
    }
  });
  return doc.body.innerHTML;
}

const FILE_EXTENSIONS: Record<string, string> = {
  javascript: 'js',
  js: 'js',
  jsx: 'jsx',
  typescript: 'ts',
  ts: 'ts',
  tsx: 'tsx',
  python: 'py',
  py: 'py',
  bash: 'sh',
  sh: 'sh',
  shell: 'sh',
  zsh: 'sh',
  json: 'json',
  html: 'html',
  xml: 'xml',
  css: 'css',
  less: 'less',
  scss: 'scss',
  markdown: 'md',
  md: 'md',
  sql: 'sql',
  yaml: 'yml',
  yml: 'yml',
  go: 'go',
  rust: 'rs',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  csharp: 'cs',
  php: 'php',
  ruby: 'rb',
  plaintext: 'txt',
  text: 'txt',
};

function extractText(value: unknown): string {
  if (value == null || typeof value === 'boolean') {
    return '';
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map(extractText).join('');
  }
  if (typeof value === 'object' && value && 'props' in value) {
    return extractText((value as { props?: { children?: unknown } }).props?.children);
  }
  return '';
}

function readLanguage(className?: string | string[]) {
  const value = Array.isArray(className) ? className.join(' ') : String(className || '');
  const matched = value.match(/language-([\w-]+)/);
  return matched ? matched[1] : '';
}

function codeFileName(language: string) {
  const ext = FILE_EXTENSIONS[language]
    || (language && /^[a-z0-9]+$/i.test(language) ? language : 'txt');
  return `code.${ext}`;
}

async function copyCode(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    message.success('已复制');
  } catch (error) {
    message.error('复制失败');
  }
}

function downloadCode(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function MarkdownCode({
  className,
  children,
}: {
  className?: string;
  children?: unknown;
}) {
  const language = readLanguage(className);
  const classText = Array.isArray(className) ? className.join(' ') : String(className || '');
  const source = extractText(children).replace(/\n$/, '');
  const block = classText.includes('hljs') || Boolean(language) || source.includes('\n');

  if (!block) {
    return <code className={className}>{children as string}</code>;
  }

  if (/^(svg|html|xml)$/i.test(language) && /<\s*svg[\s>]/i.test(source)) {
    return (
      <div className="md-html-block">
        <span className="md-code-lang">{language}</span>
        <span className="md-code-actions">
          <Button size="small" onClick={() => copyCode(source)}>复制</Button>
          <Button size="small" onClick={() => downloadCode(source, codeFileName(language))}>下载</Button>
        </span>
        <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(source) }} />
      </div>
    );
  }

  return (
    <code className={className}>
      <span className="md-code-lang">{language || 'text'}</span>
      <span className="md-code-actions">
        <Button size="small" onClick={() => copyCode(source)}>复制</Button>
        <Button size="small" onClick={() => downloadCode(source, codeFileName(language))}>下载</Button>
      </span>
      {children as string}
    </code>
  );
}

type MarkdownViewProps = {
  text: string;
};

export default function MarkdownView({ text }: MarkdownViewProps) {
  if (!text) {
    return null;
  }

  return (
    <div className="markdown-view">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        remarkRehypeOptions={{ allowDangerousHtml: true }}
        rehypePlugins={[
          rehypeRaw,
          rehypeSanitize,
          [rehypeHighlight, { detect: true, ignoreMissing: true }],
        ]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          code: MarkdownCode,
        }}
      >
        {String(text)}
      </ReactMarkdown>
    </div>
  );
}
