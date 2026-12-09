import { Hono } from "hono";
import { z } from "zod";
import { db } from "../lib/db";
import { projects, semanticLayers } from "../db/schema";
import { eq } from "drizzle-orm";
import { generateSQL } from "../lib/nl-to-sql";
import { validateSQL } from "../lib/sql-validator";
import { queryWithRLS } from "../lib/rls";
import { AppError } from "../errors";
import type { AuthEnv } from "../middleware/auth";
import type { ChartSpec } from "@vizzly-sa/shared";
import { authMiddleware } from "../middleware/auth";
import { trackUsage } from "../lib/usage";
import { checkUsageLimit } from "../lib/limits";
import { generateCacheKey, getCachedQuery, setCachedQuery } from "../lib/cache";
import { logAudit } from "../lib/audit";
import { decrypt } from "../lib/crypto";
import { queryRatelimit } from "../lib/ratelimit";
import crypto from "node:crypto";

export const queryRoutes = new Hono<AuthEnv>();

const nlRequestSchema = z.object({
  question: z.string().min(1).max(500),
  projectId: z.string().uuid(),
  dateRange: z.object({
    from: z.string(),
    to: z.string()
  }).optional(),
  // V4 FIX: Conversation history (no hard limit, controlled by SDK)
  conversationHistory: z.array(
    z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string(),
    })
  ).optional(),
});

queryRoutes.post("/nl", authMiddleware, async (c) => {
  const requestStart = Date.now();

  const logger = c.get("logger");
  const claims = c.get("embedClaims"); 
  const projectId = c.get("projectId"); 

  const { success } = await queryRatelimit.limit(claims.tenant_id);
  if (!success) {
    throw new AppError("rate_limited", "Too many requests. Please wait a moment and try again.", 429);
  }

  await checkUsageLimit(projectId);
  trackUsage(projectId, claims.tenant_id).catch(console.error);

  const body = await c.req.json();
  const parsed = nlRequestSchema.safeParse({ ...body, projectId });
  
  if (!parsed.success) {
    throw new AppError("invalid_request", "Invalid payload", 400, parsed.error.message);
  }

  const { question, dateRange, conversationHistory } = parsed.data;

  const [project] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!project) throw new AppError("invalid_request", "Project not found", 404);

  const [layerRecord] = await db.select().from(semanticLayers).where(eq(semanticLayers.projectId, projectId));
  if (!layerRecord) throw new AppError("invalid_request", "Semantic layer not found", 404);
  if (!layerRecord.published) {
    throw new AppError("invalid_request", "The semantic layer has not been published yet. Please publish it in the dashboard.", 400);
  }

  const layerHash = crypto.createHash("sha256").update(JSON.stringify(layerRecord.layer)).digest("hex");
  
  const cacheKey = generateCacheKey(
    projectId, 
    claims.tenant_id, 
    claims.role, 
    question + (dateRange ? `:${dateRange.from}:${dateRange.to}` : ""), 
    layerHash
  );
  
  const cachedResult = await getCachedQuery(cacheKey);
  
  if (cachedResult) {
    logger.info("Returning cached NL query result");
    return c.json({ 
      ...(cachedResult as any), 
      meta: { ...(cachedResult as any).meta, cached: true } 
    });
  }

  const connectionString = decrypt(project.dbConnectionStringEncrypted);
  const caCertificate = project.caCertificateEncrypted ? decrypt(project.caCertificateEncrypted) : null;

  logger.info({ questionLength: question.length }, "Generating SQL");
  let { sql, explanation } = await generateSQL(
    question, 
    layerRecord.layer, 
    dateRange,
    undefined,
    undefined,
    conversationHistory // V4 FIX: Pass conversation history
  );

  logger.info({ hasSql: !!sql }, "Validating SQL");
  let validatedSql = validateSQL(sql, layerRecord.layer);

  logger.info("Executing query");
  const dbStart = Date.now();
  let rows: any[];
  
  try {
    rows = await queryWithRLS(projectId, connectionString, claims.tenant_id, caCertificate, async (tx) => {
      const safeSql = `SELECT * FROM (${validatedSql.replace(/;+$/, "")}) AS _vizzly_inner LIMIT 1000`;
      return await tx.unsafe(safeSql); 
    });
  } catch (err: any) {
    logger.warn({ err: err.message }, "Initial query failed, attempting self-correction");
    
    // R3 FIX: Self-correction retry (also passes conversation history)
    try {
      const correction = await generateSQL(
        question, 
        layerRecord.layer, 
        dateRange, 
        err.message, 
        sql,
        conversationHistory // V4 FIX: Pass history to self-correction too
      );
      sql = correction.sql;
      explanation = correction.explanation;
      validatedSql = validateSQL(sql, layerRecord.layer);

      rows = await queryWithRLS(projectId, connectionString, claims.tenant_id, caCertificate, async (tx) => {
        const safeSql = `SELECT * FROM (${validatedSql.replace(/;+$/, "")}) AS _vizzly_inner LIMIT 1000`;
        return await tx.unsafe(safeSql); 
      });
      logger.info("Self-correction succeeded!");
    } catch (retryErr: any) {
      logger.error({ err: retryErr }, "Self-correction failed");
      throw new AppError("invalid_sql", "I couldn't understand that question—try rephrasing.", 400);
    }
  }
  
  const queryMs = Date.now() - dbStart;

  const isNumericString = (val: any) => typeof val === "string" && /^-?\d+(\.\d+)?$/.test(val);
  
  const columns = rows.length > 0 
    ? Object.keys(rows[0]).map(key => {
        const sampleVal = rows[0][key];
        const isNumeric = typeof sampleVal === "number" || isNumericString(sampleVal);
        
        const matchedMetric = layerRecord.layer.metrics?.find(
          m => m.sqlExpression.toLowerCase().includes(key.toLowerCase())
        );
        
        return {
          name: key,
          label: key.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
          type: isNumeric ? "numeric" : "text" as any,
          format: matchedMetric?.format,
        };
      })
    : [];

  let chartType: "table" | "bar" | "line" | "pie" = "table";
  
  if (columns.length >= 2) {
    const hasDateColumn = layerRecord.layer.tables.some((table) =>
      table.columns.some((col) => 
        ["timestamp", "date"].includes(col.type) &&
        columns.some((c) => c.name === col.name)
      )
    );

    const hasNumericColumn = columns.some((c) => c.type === "numeric");

    if (hasDateColumn && hasNumericColumn) {
      chartType = "line";
    } else if (hasNumericColumn && columns.length === 2) {
      chartType = "bar";
    }
  }

  const chartSpec: ChartSpec = {
    chartType: chartType,
    columns,
    rows,
    meta: {
      explanation,
      sql: claims.role === "admin" ? sql : undefined,
      queryMs,
      totalMs: Date.now() - requestStart,
      aiMs: Date.now() - requestStart - queryMs,
      cached: false,
      rowCount: rows.length,
      truncated: false,
    }
  };

  logAudit(projectId, claims.user_id, "query", { questionLength: question.length }).catch(console.error);
  await setCachedQuery(cacheKey, chartSpec, 60);

  return c.json(chartSpec);
});