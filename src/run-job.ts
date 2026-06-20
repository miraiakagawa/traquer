import dotenv from 'dotenv';
dotenv.config();

/**
 * Standalone CLI entry point for running tracker jobs on a schedule (e.g. launchd/cron).
 *
 * The jobs are otherwise only reachable via an authenticated `POST /jobs` HTTP route, which
 * requires keeping the Express server up. This runner executes a single job and exits, so a
 * scheduler can invoke it directly without a long-running server.
 *
 * NOTE: the database modules are imported dynamically *inside* main(), after dotenv.config()
 * has run. ESM hoists static `import`s and evaluates them before the module body, so a static
 * import of sequelize would initialize the connection (reading process.env) before .env is
 * loaded — leaving credentials undefined when run on a host (rather than in a container where
 * env is injected directly). Dynamic imports are not hoisted, so they see the loaded env.
 *
 * Usage:
 *   node --loader ts-node/esm ./src/run-job.ts <refresh-data|check-subscriptions>
 */

const VALID_JOBS = ['refresh-data', 'check-subscriptions'] as const;
type JobName = (typeof VALID_JOBS)[number];

function isJobName(value: string | undefined): value is JobName {
  return value !== undefined && (VALID_JOBS as readonly string[]).includes(value);
}

async function main() {
  const jobName = process.argv[2];

  if (!isJobName(jobName)) {
    console.error(
      `(run-job.ts) Error: unknown or missing job name "${jobName ?? ''}". ` +
      `Expected one of: ${VALID_JOBS.join(', ')}.`,
    );
    process.exit(1);
  }

  const { default: sequelize } = await import('./config/sequelize.js');

  try {
    await sequelize.authenticate();
  } catch (error) {
    console.error(
      `(run-job.ts) Error: could not connect to Postgres at host="${process.env.POSTGRES_HOST}" ` +
      `db="${process.env.POSTGRES_DB}" user="${process.env.POSTGRES_USER}". ` +
      'Is the database running and reachable from this process?',
    );
    console.error(error);
    process.exit(1);
  }

  try {
    const job = jobName === 'refresh-data'
      ? (await import('./jobs/refresh-data.js')).default
      : (await import('./jobs/check-subscriptions.js')).default;
    const result = await job();
    console.log(`(run-job.ts) Job "${jobName}" finished. Result: ${JSON.stringify(result)}`);
    await sequelize.close();
    process.exit(0);
  } catch (error) {
    console.error(`(run-job.ts) Error: job "${jobName}" threw and did not complete.`);
    console.error(error);
    await sequelize.close();
    process.exit(1);
  }
}

main();
