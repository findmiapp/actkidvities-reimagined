const competitionProjects = new Set([
  "cpjbdxvbnispvqasdvit",
  "ayjrgujylzbufoscaunb",
]);

const loopbackHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** @param {URL} url */
function assertUnadornedOrigin(url) {
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Supabase API settings must be bare origins.");
  }
}

/** @param {string} value */
export function developmentSupabaseOrigin(value) {
  const url = new URL(value);
  assertUnadornedOrigin(url);

  if (loopbackHosts.has(url.hostname) && url.protocol === "http:" && url.port) {
    return { url, project: null };
  }

  const project = url.hostname.match(/^([a-z0-9]{20})\.supabase\.co$/)?.[1];
  if (!project || url.protocol !== "https:" || url.port) {
    throw new Error("Use a canonical hosted Supabase origin or a port on loopback.");
  }
  if (competitionProjects.has(project)) {
    throw new Error("Use an isolated Supabase stack for post-competition development.");
  }

  return { url, project };
}

/** @param {NodeJS.ProcessEnv} environment */
export function assertDevelopmentEnvironment(environment) {
  const origins = ["DISCOVERY", "FAMILY"].map((name) => {
    const value = environment[`NEXT_PUBLIC_${name}_SUPABASE_URL`];
    const key = environment[`NEXT_PUBLIC_${name}_SUPABASE_PUBLISHABLE_KEY`];
    if (Boolean(value) !== Boolean(key)) {
      throw new Error(`Configure both the ${name} Supabase origin and publishable key.`);
    }
    return value ? developmentSupabaseOrigin(value).url.origin : null;
  });
  if (origins[0] && origins[0] === origins[1]) {
    throw new Error("Use distinct Supabase origins for Discovery and Family.");
  }
}

/** @param {string} apiOrigin @param {string} connectionString */
export function developmentDatabaseConnection(apiOrigin, connectionString) {
  const { url, project } = developmentSupabaseOrigin(apiOrigin);
  const database = new URL(connectionString);
  const postgres = ["postgres:", "postgresql:"].includes(database.protocol);
  const local = project === null && loopbackHosts.has(database.hostname)
    && Number(database.port) === Number(url.port) + 1;
  const hosted = project !== null && (
    database.hostname === `db.${project}.supabase.co`
    || (database.hostname.endsWith(".pooler.supabase.com") && database.username === `postgres.${project}`)
  );
  if (!postgres || (!local && !hosted)) {
    throw new Error("The database connection must match its isolated Supabase origin.");
  }
  if (hosted && !database.searchParams.has("sslmode")) database.searchParams.set("sslmode", "require");
  return { origin: url.origin, dsn: database.href };
}
