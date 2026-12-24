import { randomUUID } from "node:crypto";
import { jobs, jobResult, jobState, maxAgeHours } from "./operations.js";

const collection = (db) => db.collection("nestme_job_status");
export async function observedJob(db, name, run) {
  if (!jobs.includes(name)) throw new Error("Unknown job");
  const runId = randomUUID();
  const startedAt = new Date();
  const scoped = { _id: name, runId };
  let saved = false;
  try {
    await collection(db).replaceOne(
      { _id: name },
      { ...scoped, startedAt, status: "running" },
      { upsert: true, maxTimeMS: 1500 },
    );
    saved = true;
  } catch {
    console.warn("Unable to record job start", name);
  }
  let outcome = { status: "failed", failed: 1 };
  try {
    const stats = await run();
    outcome = jobResult(stats);
    return stats;
  } finally {
    if (saved) {
      try {
        await collection(db).updateOne(
          scoped,
          {
            $set: {
              ...outcome,
              finishedAt: new Date(),
              durationMs: Date.now() - startedAt.getTime(),
            },
          },
          { maxTimeMS: 1500 },
        );
      } catch {
        console.warn("Unable to record job completion", name);
      }
    }
  }
}

export async function jobSummary(db) {
  const hours = maxAgeHours(process.env.NESTME_JOB_MAX_AGE_HOURS);
  const rows = await collection(db)
    .find(
      { _id: { $in: jobs } },
      {
        projection: {
          _id: 1,
          status: 1,
          startedAt: 1,
          finishedAt: 1,
          durationMs: 1,
          processed: 1,
          visits: 1,
          notified: 1,
          accepted: 1,
          failed: 1,
          retry: 1,
          more: 1,
        },
        maxTimeMS: 3000,
      },
    )
    .toArray();
  return {
    hours,
    jobs: jobs.map((name) => {
      const row = rows.find((r) => r._id === name);
      return { ...row, name, state: jobState(row, Date.now(), hours) };
    }),
  };
}
