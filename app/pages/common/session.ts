export type SessionUser = {
  id: number;
  username: string;
  role: string;
  nickname: string;
};

let current: SessionUser | null = null;

export function getSessionUser() {
  return current;
}

export function setSessionUser(user: SessionUser | null) {
  current = user;
}
