import { createAdminAccount } from "./auth.mjs";

try {
  await createAdminAccount({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  console.log("Admin account created.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
