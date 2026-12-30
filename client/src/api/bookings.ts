import { api, getAll, getPage } from "../utils/api";

export type BookingFilter = Record<string, string | number>;

export const bookingsApi = {
  list: <T>() => getAll<T>("/user/bookings"),
  listPage: <T>(params: Record<string, string | number> = {}) =>
    getPage<T>("/user/bookings", { limit: 25, ...params }),
  detail: (id: number) => api.get("/user/bookings/" + id),
  create: (data: object) => api.post("/user/bookings", data),
  cancel: (id: number, reason?: string) => api.patch("/user/bookings/" + id + "/cancel", { reason }),
  adminList: <T>(params: BookingFilter = {}) => getAll<T>("/admin/bookings", params),
  adminListPage: <T>(params: BookingFilter = {}) =>
    getPage<T>("/admin/bookings", { limit: 25, ...params }),
  adminExport: (params: BookingFilter = {}, format: "json" | "csv" = "csv") =>
    api.get("/admin/bookings/export", {
      params: { ...params, format },
      ...(format === "csv" ? { responseType: "blob" as const } : {}),
    }),
  adminDetail: (id: number) => api.get("/admin/bookings/" + id),
  adminHistory: (id: number) => api.get("/admin/bookings/" + id + "/history"),
  adminCreate: (data: object) => api.post("/admin/bookings", data),
  setStatus: (id: number, data: object) => api.patch("/admin/bookings/" + id + "/status", data),
  setPayment: (id: number, data: object) => api.patch("/admin/bookings/" + id + "/payment", data),
  exportCsv: (params: Record<string, string | number> = {}) =>
    api.get("/admin/bookings/export", { params: { ...params, format: "csv" }, responseType: "blob" }),
};
