import { api, getPage } from "../utils/api";

export type UserStatus = "active" | "suspended" | "archived";

export const usersApi = {
  adminListPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/admin/users", { limit: 25, ...params }),
  adminDetail: (id: number) => api.get("/admin/users/" + id),
  flag: (id: number, status: UserStatus) => api.patch(`/admin/users/${id}/flag`, { status }),
  remove: (id: number) => api.delete(`/admin/users/${id}`),
};
