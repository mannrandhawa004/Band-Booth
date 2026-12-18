import { api } from "../utils/api";

export const settingsApi = {
  public: () => api.get("/settings"),
  user: () => api.get("/user/settings"),
  admin: () => api.get("/admin/settings"),
  update: (data: object) => api.put("/admin/settings", data),
  upsert: (data: object) => api.post("/admin/settings", data),
  remove: (key: string) => api.delete("/admin/settings/" + encodeURIComponent(key)),
};
