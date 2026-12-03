interface ApiErrorBody {
  error: { message: string; code: string; details?: unknown };
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class SessionExpiredError extends Error {
  constructor() {
    super("Session expired — please sign in again");
    this.name = "SessionExpiredError";
  }
}

export async function toApiError(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as ApiErrorBody | null;

  return new ApiError(
    res.status,
    body?.error?.message ?? `Request failed with status ${res.status}`,
    body?.error?.code ?? "UNKNOWN",
    body?.error?.details,
  );
}
