import { ZodError } from "zod";
import { ensureSchema } from "@/db/ensure";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function route<T>(fn: () => Promise<T>): Promise<Response> {
  try {
    await ensureSchema();
    const data = await fn();
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ZodError) {
      const issue = e.issues[0];
      const where = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
      return Response.json({ error: `${where}${issue?.message ?? "Invalid input"}` }, { status: 400 });
    }
    if (e instanceof HttpError) {
      return Response.json({ error: e.message }, { status: e.status });
    }
    console.error(e);
    return Response.json({ error: "Something went wrong on the server" }, { status: 500 });
  }
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}
