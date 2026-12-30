import { http } from "./http";

export const authApi = {
  sendOtp: <T>(email: string) => http.post<T>("/user/auth/signup/send-otp", { email }),
  verifyOtp: <T>(email: string, otp: string) => http.post<T>("/user/auth/signup/verify-otp", { email, otp }),
  createPassword: <T>(email: string, password: string, confirmPassword: string) => http.post<T>("/user/auth/signup/create-password", { email, password, confirmPassword }),
  sendResetOtp: <T>(email: string) => http.post<T>("/user/auth/forgot-password/send-otp", { email }),
  verifyResetOtp: <T>(email: string, otp: string) => http.post<T>("/user/auth/forgot-password/verify-otp", { email, otp }),
  resetPassword: <T>(payload: { email: string; new_password: string; confirm_password?: string; otp?: string }) =>
    http.post<T>("/user/auth/forgot-password/reset-password", payload),
  login: <T>(role: "user" | "admin", credentials: { email: string; password: string }) => http.post<T>("/" + role + "/auth/login", credentials),
  changePassword: <T>(token: string, payload: { old_password: string; new_password: string; confirm_password: string }) =>
    http.patch<T>("/user/auth/change-password", payload, {
      headers: { Authorization: "Bearer " + token },
    }),
};
