import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ProjectOwner = {
  id: number;
  username: string;
  nickname: string;
};

export type ProjectItem = {
  id: number;
  name: string;
  code: string;
  description: string;
  driveFolderId: string;
  owners: ProjectOwner[];
};

export type ProjectState = {
  list: ProjectItem[];
  currentId: number | null;
  loaded: boolean;
  error: string;
};

const projectSlice = createSlice({
  name: 'project',
  initialState: {
    list: [],
    currentId: null,
    loaded: false,
    error: '',
  } as ProjectState,
  reducers: {
    setProjectState(state, action: PayloadAction<Partial<ProjectState>>) {
      Object.assign(state, action.payload);
    },
  },
});

export const { setProjectState } = projectSlice.actions;
export default projectSlice.reducer;
