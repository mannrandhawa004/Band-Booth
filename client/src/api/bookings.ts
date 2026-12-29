import { api, getAll, getPage } from "../utils/api";

export const bookingsApi = {
  list: <T>() => getAll<T>("/user/bookings"),
  listPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/user/bookings", { limit: 25, ...params }),
  detail: (id: number) => api.get("/user/bookings/" + id),
  create: (data: object) => api.post("/user/bookings", data),
  cancel: (id: number, reason?: string) => api.patch("/user/bookings/" + id + "/cancel", { reason }),
  adminList: <T>(params: Record<string, string | number> = {}) => getAll<T>("/admin/bookings", params),
  adminListPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/admin/bookings", { limit: 25, ...params }),
  adminDetail: (id: number) => api.get("/admin/bookings/" + id),
  adminCreate: (data: object) => api.post("/admin/bookings", data),
  setStatus: (id: number, data: object) => api.patch("/admin/bookings/" + id + "/status", data),
};
