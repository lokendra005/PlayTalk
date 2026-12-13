export async function call<T>(
  path: string,
  body?: unknown,
  retries = 0,
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const result = await response.json();
  if (result.error?.code === "BILLING_BUSY" && retries < 4) {
    await new Promise((r) => setTimeout(r, 500 * 2 ** retries));
    return call<T>(path, body, retries + 1);
  }
  if (!response.ok || !result.ok)
    throw Object.assign(
      new Error(result.error?.message || "Couldn’t connect. Try again."),
      { code: result.error?.code },
    );
  return result.data;
}
