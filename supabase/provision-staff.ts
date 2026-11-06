import { pool } from "../src/lib/server/database";

// Owner-only setup utility. Run after the person creates and verifies an account.
// No password is accepted here. Public website users cannot invoke this utility.
async function main() {
  const [email, role, confirmation] = process.argv.slice(2);
  if (!email || !["admin", "warehouse", "pickup"].includes(role) || confirmation !== "--confirm") {
    throw new Error("Usage: provision-staff.ts EMAIL admin|warehouse|pickup --confirm");
  }
  const result = await pool.query(`update public.mc_profiles p
    set role=$1, profile=jsonb_set(p.profile,'{role}',to_jsonb($1::text))
    from auth.users u where p.auth_id=u.id and p.workspace='live' and lower(u.email)=lower($2)
      and u.email_confirmed_at is not null returning p.id`, [role, email]);
  if (result.rowCount !== 1) throw new Error("No verified live account matched. Create and verify the account first.");
  process.stdout.write(`Private live ${role} access granted. Sign in at ${role === "admin" ? "/admin" : `/${role}`} with the account's existing password.\n`);
}
main().catch(error => {
  process.stderr.write(error instanceof Error && !("code" in error) ? `${error.message}\n` : "Staff setup failed. Credentials suppressed.\n");
  process.exitCode = 1;
}).finally(() => pool.end());
