import { Button, Space, message } from 'antd';
import { DislikeOutlined, LikeOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import curl from '$doublecoreCurl';

type FeedbackBarProps = {
  question: string;
  answer: string;
  threadId?: string;
  runId?: string;
  projectId?: number;
};

export default function FeedbackBar({
  question,
  answer,
  threadId,
  runId,
  projectId,
}: FeedbackBarProps) {
  const submit = async (type: 'positive' | 'negative' | 'miss') => {
    const res = await curl({
      method: 'post',
      url: '/api/feedback',
      data: { type, question, answer, threadId, runId, projectId },
    });
    if (res?.success) {
      message.success('感谢反馈');
    }
  };

  return (
    <Space wrap style={{ marginTop: 8 }}>
      <Button size="small" icon={<LikeOutlined />} onClick={() => submit('positive')}>
        有帮助
      </Button>
      <Button size="small" icon={<DislikeOutlined />} onClick={() => submit('negative')}>
        不准确
      </Button>
      <Button size="small" icon={<QuestionCircleOutlined />} onClick={() => submit('miss')}>
        未命中
      </Button>
    </Space>
  );
}
