import { api, getAll, getPage } from "../utils/api";

export const instrumentsApi = {
  list: <T>() => getAll<T>("/user/instruments"),
  listPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/user/instruments", { limit: 25, ...params }),
  available: <T>(date: string, start_time: string, end_time: string) =>
    getAll<T>("/user/instruments/available", { date, start_time, end_time }),
  adminList: <T>(params: Record<string, string | number> = {}) => getAll<T>("/admin/instruments", params),
  adminListPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/admin/instruments", { limit: 25, ...params }),
  adminDetail: (id: number) => api.get("/admin/instruments/" + id),
  create: (data: object) => api.post("/admin/instruments", data),
  update: (id: number, data: object) => api.put("/admin/instruments/" + id, data),
  remove: (id: number) => api.delete("/admin/instruments/" + id),
  stock: (id: number, data: object) => api.patch("/admin/instruments/" + id + "/stock", data),
};
