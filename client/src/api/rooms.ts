import { api, getAll } from "../utils/api";

export const roomsApi = {
  list: <T>() => getAll<T>("/user/rooms"),
  detail: (id: string | number) => api.get("/user/rooms/" + id),
  availability: (id: string | number, date: string) => api.get("/user/rooms/" + id + "/availability", { params: { date } }),
  adminList: <T>(params: Record<string, string | number> = {}) => getAll<T>("/admin/rooms", params),
  adminDetail: (id: number) => api.get("/admin/rooms/" + id),
  create: (data: object) => api.post("/admin/rooms", data),
  update: (id: number, data: object) => api.put("/admin/rooms/" + id, data),
  remove: (id: number) => api.delete("/admin/rooms/" + id),
};
