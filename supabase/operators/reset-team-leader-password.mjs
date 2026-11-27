import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { pathToFileURL } from "node:url";
import { parseEnv } from "node:util";

const teamLeaderId = "8d98f2b7-c5b7-446b-a8f0-ac0a97b8f7fc";
const envFile = new URL("../../.env.local", import.meta.url);
class OperatorError extends Error {}

async function prompt(label) {
  if (!stdin.isTTY || !stdout.isTTY) throw new OperatorError("Use an interactive terminal.");

  const hiddenOutput = new Writable({ write(_chunk, _encoding, done) { done(); } });
  const terminal = createInterface({ input: stdin, output: hiddenOutput, terminal: true, historySize: 0 });
  const cancel = new AbortController();
  terminal.once("SIGINT", () => cancel.abort());
  terminal.once("close", () => cancel.abort());
  stdout.write(label + " ");
  try {
    return await terminal.question("", { signal: cancel.signal });
  } catch {
    throw new OperatorError("Operator input cancelled.");
  } finally {
    terminal.close();
    hiddenOutput.destroy();
    stdout.write("\n");
  }
}

function adminHeaders(key, projectRef) {
  if (/^sb_secret_[A-Za-z0-9_-]+$/.test(key)) return { apikey: key };

  if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(key)) {
    let claims;
    try {
      claims = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"));
    } catch {
      throw new OperatorError("Invalid Supabase key.");
    }
    if (claims?.role === "service_role" && claims.ref === projectRef) {
      return { apikey: key, Authorization: "Bearer " + key };
    }
  }
  throw new OperatorError("Use a Supabase secret key or this project's legacy service-role key.");
}

async function readAccount(request, url, options) {
  const updating = options.method === "PUT";
  const outcome = updating
    ? "Password update was not confirmed. Check Supabase Auth logs and verify the outcome before retrying."
    : "Admin account lookup could not be verified. No password update was sent.";
  let response;
  try {
    response = await request(url, { ...options, redirect: "error", signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new OperatorError(outcome);
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new OperatorError("Supabase Admin API returned HTTP " + response.status + ". " + outcome);
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new OperatorError(outcome);
  }
  const account = payload?.user ?? payload;
  if (account?.id !== teamLeaderId) throw new OperatorError(outcome);
  return account;
}

export async function runReset({ execute, configuredUrl, ask = prompt, request = fetch, write = console.log }) {
  const origin = /^https:\/\/([a-z0-9]{20})\.supabase\.co\/?$/i.exec(configuredUrl?.trim() ?? "");
  if (!origin) throw new OperatorError("Set SUPABASE_URL in .env.local to your hosted HTTPS Supabase project URL.");

  const projectRef = origin[1].toLowerCase();
  write("Supabase project: " + projectRef);
  write("Team Leader Auth UUID: " + teamLeaderId);
  if (!execute) {
    write("Review only. No network request was made.");
    return;
  }

  if ((await ask("Type the project reference from the Supabase dashboard to proceed:")) !== projectRef) {
    throw new OperatorError("Cancelled. The project reference did not match.");
  }
  const headers = adminHeaders(await ask("Supabase secret key or legacy service-role key (hidden):"), projectRef);
  const url = new URL("/auth/v1/admin/users/" + teamLeaderId, "https://" + projectRef + ".supabase.co");
  const account = await readAccount(request, url, { method: "GET", headers });
  if (!account.email_confirmed_at || typeof account.email !== "string" || !account.email || account.deleted_at
    || Date.parse(account.banned_until) > Date.now()) {
    throw new OperatorError("The account is no longer in the state reported by the diagnostic. No password update was sent.");
  }
  const expected = await ask("Enter the email you independently verified for this account (hidden):");
  if (account.email.toLowerCase() !== expected.trim().toLowerCase()) {
    throw new OperatorError("Account email did not match. No password update was sent.");
  }
  const password = await ask("New password (hidden):");
  if (password !== await ask("Re-enter new password (hidden):")) {
    throw new OperatorError("Passwords did not match. No password update was sent.");
  }
  if (password.length < 12 || Buffer.byteLength(password, "utf8") > 72 || !password.trim()) {
    throw new OperatorError("Use at least 12 characters and no more than 72 UTF-8 bytes. No password update was sent.");
  }
  if (await ask("Type RESET to submit the password update:") !== "RESET") {
    write("Cancelled. No password update was sent.");
    return;
  }

  await readAccount(request, url, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  write("Supabase confirmed the password update for the requested Auth UUID.");
}

async function main(args) {
  if (args.length && (args.length !== 1 || args[0] !== "--execute")) {
    throw new OperatorError("Usage: node supabase/operators/reset-team-leader-password.mjs [--execute]");
  }
  let configured;
  try {
    configured = parseEnv(await readFile(envFile, "utf8")).SUPABASE_URL;
  } catch {
    throw new OperatorError("Unable to read SUPABASE_URL from the project .env.local file.");
  }
  await runReset({ execute: args[0] === "--execute", configuredUrl: configured });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof OperatorError ? error.message : "Operator script failed. Verify the outcome before retrying.");
    process.exitCode = 1;
  }
}
