export {
  getSupabaseConfig,
  isSupabaseConfigured,
  requireSupabaseConfig,
  type SupabaseConfig,
} from "./config";

export {
  SAMPLE_SIMULATORS,
  isAdminProfileRecord,
  isSimulatorRecord,
  isSimulatorStatus,
  normalizeSimulatorFolder,
  normalizeSimulatorUrl,
  resolveAcademyCode,
  type AdminProfileRecord,
  type SettingRecord,
  type SimulatorRecord,
  type SimulatorStatus,
} from "./types";

export { createSupabaseBrowserClient } from "./client";
export { createSupabaseServerClient } from "./server";
export {
  getAccessibleSimulators,
  getCurrentAdmin,
  requireAdmin,
  type AuthenticatedAdminUser,
  type CurrentAdminResult,
  type RequireAdminResult,
} from "./auth";
