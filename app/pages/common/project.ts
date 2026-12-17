import { useSelector } from 'react-redux';
import type { ProjectState } from '../store/project';

type RootState = {
  project: ProjectState;
};

export function useCurrentProject() {
  const project = useSelector((state: RootState) => state.project);
  const current = project.list.find((item) => item.id === project.currentId) || null;
  return { ...project, current };
}
